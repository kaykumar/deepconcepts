/**
 * Reads the corpus off disk and assembles the concept graph.
 *
 * The corpus is the source of truth — local Claude Code agents write JSON and
 * HTML files, and this module turns them into the graph the site navigates.
 * Nothing here touches the database; membership is a separate concern.
 */

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Concept, ConceptIndexEntry, Edge } from "./schema.ts";
import { guessTechnology } from "./schema.ts";
import { extractRefs, slugToTitle } from "./markup.ts";
import { buildSearchIndex, search as runSearch, type SearchIndex } from "./search.ts";

export type { Concept, ConceptIndexEntry, Edge } from "./schema.ts";

import { CORPUS_ROOT } from "../corpus.ts";

const CONCEPT_DIR = join(CORPUS_ROOT, "concepts");
const LESSON_DIR = join(CORPUS_ROOT, "lessons");

export interface Corpus {
  bySlug: Map<string, ConceptIndexEntry>;
  all: ConceptIndexEntry[];
  published: ConceptIndexEntry[];
  /** Stubs ranked by inbound demand — the write-next queue. */
  queue: ConceptIndexEntry[];
  /** Lowercased alias (and title, and slug) -> slug. */
  aliasToSlug: Map<string, string>;
}

let cache: { corpus: Corpus; at: number } | null = null;
const TTL = process.env.NODE_ENV === "production" ? 60_000 : 0;

export function getCorpus(): Corpus {
  if (cache && Date.now() - cache.at < TTL) return cache.corpus;
  const corpus = buildCorpus();
  cache = { corpus, at: Date.now() };
  return corpus;
}

export function lessonPath(slug: string): string {
  return join(LESSON_DIR, `${slug}.html`);
}

export function readLesson(slug: string): string | null {
  const p = lessonPath(slug);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
}

export function readConceptFiles(): { file: string; raw: unknown }[] {
  if (!existsSync(CONCEPT_DIR)) return [];
  return readdirSync(CONCEPT_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => ({
      file: `content/concepts/${f}`,
      raw: JSON.parse(readFileSync(join(CONCEPT_DIR, f), "utf8")),
    }));
}

function buildCorpus(): Corpus {
  const concepts: Concept[] = readConceptFiles().map((f) => f.raw as Concept);
  const bySlug = new Map<string, ConceptIndexEntry>();

  for (const c of concepts) {
    bySlug.set(c.slug, {
      ...c,
      hasLesson: existsSync(lessonPath(c.slug)),
      backlinks: [],
      demand: 0,
    });
  }

  // Edges declared in the record, plus edges discovered in lesson prose. A
  // [[link]] the author never declared still belongs in the graph.
  const outbound = new Map<string, Edge[]>();
  for (const c of bySlug.values()) {
    const edges: Edge[] = [...c.edges];
    const lesson = c.hasLesson ? readLesson(c.slug) : null;
    if (lesson) {
      for (const slug of extractRefs(lesson)) {
        if (slug === c.slug) continue;
        if (!edges.some((e) => e.slug === slug)) {
          edges.push({ slug, kind: "mentions" });
        }
      }
    }
    outbound.set(c.slug, edges);
    c.edges = edges;
  }

  // Any edge target with no record of its own becomes a virtual stub, so a link
  // written today never 404s just because the build has not run yet.
  for (const [from, edges] of outbound) {
    for (const e of edges) {
      if (!bySlug.has(e.slug)) {
        bySlug.set(e.slug, virtualStub(e.slug, from));
      }
    }
  }

  for (const [from, edges] of outbound) {
    const source = bySlug.get(from)!;
    for (const e of edges) {
      const target = bySlug.get(e.slug)!;
      target.backlinks.push({ slug: from, kind: e.kind, note: e.note });
      if (source.status === "published") target.demand++;
    }
  }

  const all = [...bySlug.values()];
  const aliasToSlug = new Map<string, string>();
  for (const c of all) {
    for (const name of [c.title, ...c.aliases]) {
      const key = name.toLowerCase().trim();
      if (key && !aliasToSlug.has(key)) aliasToSlug.set(key, c.slug);
    }
  }

  return {
    bySlug,
    all,
    published: all
      .filter((c) => c.status === "published" && c.hasLesson)
      .sort((a, b) => a.title.localeCompare(b.title)),
    queue: all
      .filter((c) => c.status !== "published" || !c.hasLesson)
      .sort((a, b) => b.demand - a.demand || a.title.localeCompare(b.title)),
    aliasToSlug,
  };
}

function virtualStub(slug: string, referrer: string): ConceptIndexEntry {
  const inherited = readConceptFiles()
    .map((f) => f.raw as Concept)
    .find((c) => c.slug === referrer);
  return {
    slug,
    title: titleCase(slugToTitle(slug)),
    aliases: [],
    technology: guessTechnology(slug, inherited?.technology),
    subsystem: ["unclassified"],
    difficulty: 3,
    readMinutes: 0,
    status: "queued",
    tier: "pro",
    summary: "",
    misconception: "",
    edges: [],
    evidence: [],
    discoveredAt: new Date().toISOString().slice(0, 10),
    hasLesson: false,
    backlinks: [],
    demand: 0,
  };
}

function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, (m) => m.toUpperCase());
}

/** Small payload embedded in lesson pages so link hover cards need no network. */
export interface ConceptPreview {
  slug: string;
  title: string;
  summary: string;
  misconception: string;
  difficulty: number;
  readMinutes: number;
  technology: string;
  status: string;
  hasLesson: boolean;
}

export function previewsFor(slugs: string[]): Record<string, ConceptPreview> {
  const { bySlug } = getCorpus();
  const out: Record<string, ConceptPreview> = {};
  for (const slug of slugs) {
    const c = bySlug.get(slug);
    if (!c) continue;
    out[slug] = {
      slug: c.slug,
      title: c.title,
      summary: c.summary,
      misconception: c.misconception,
      difficulty: c.difficulty,
      readMinutes: c.readMinutes,
      technology: c.technology,
      status: c.status,
      hasLesson: c.hasLesson,
    };
  }
  return out;
}

// --- search -----------------------------------------------------------------

/**
 * Held on globalThis, not at module level. Next bundles instrumentation.ts,
 * each page and each route handler as separate module graphs, and a
 * module-level variable is a separate variable in each of them — measured:
 * the warm-up built the index at startup and the first /search and the first
 * /api/search each built it again. One process, one index.
 */
const G = globalThis as typeof globalThis & {
  __dcSearch?: { index: SearchIndex; stamp: string } | null;
};

/**
 * A cheap fingerprint of the content on disk: file count plus the newest
 * mtime across both content directories. ~230 stats, under 5ms. Anything an
 * agent does to the corpus — edit, add, retire — moves it.
 */
function contentStamp(): string {
  // The two directories are named literally, not looped over, so the build's
  // file tracer can see which paths are read.
  const concepts = existsSync(CONCEPT_DIR) ? readdirSync(CONCEPT_DIR) : [];
  const lessons = existsSync(LESSON_DIR) ? readdirSync(LESSON_DIR) : [];
  let newest = 0;
  for (const f of concepts) newest = Math.max(newest, statSync(join(CONCEPT_DIR, f)).mtimeMs);
  for (const f of lessons) newest = Math.max(newest, statSync(join(LESSON_DIR, f)).mtimeMs);
  return `${concepts.length + lessons.length}:${newest}`;
}

/** Strips a lesson down to prose so the index is not full of JavaScript. */
export function lessonProse(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_m, slug, label) => label ?? slug)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Building the index re-reads every lesson and runs an O(docs x terms^2)
 * co-occurrence pass — about 2 seconds, synchronously, on the event loop.
 *
 * Two earlier versions of this got the cache wrong in opposite directions. A
 * 60s TTL froze the whole site for 2s once a minute (a homepage request
 * landing mid-rebuild measured 2.28s against 0.01s warm). A TTL of zero in
 * dev rebuilt on every query, so every search took 2s while agents were
 * writing lessons under a live server — which is all the time.
 *
 * The index is now keyed by a fingerprint of the content directories, so it
 * rebuilds exactly when a lesson or concept file changes and never otherwise.
 * In production the corpus cannot change inside a running process, so the
 * stamp is read once; instrumentation.ts builds the index before the server
 * accepts its first request.
 */
export function getSearchIndex(): SearchIndex {
  const cached = G.__dcSearch;
  const stamp =
    process.env.NODE_ENV === "production" && cached ? cached.stamp : contentStamp();
  if (cached && cached.stamp === stamp) return cached.index;
  const corpus = getCorpus();
  const index = buildSearchIndex(
    corpus.all.map((c) => {
      const lesson = c.hasLesson ? readLesson(c.slug) : null;
      return {
        slug: c.slug,
        title: c.title,
        aliases: c.aliases ?? [],
        symptoms: c.symptoms ?? [],
        technology: c.technology,
        subsystem: c.subsystem ?? [],
        summary: c.summary ?? "",
        misconception: c.misconception ?? "",
        difficulty: c.difficulty,
        readMinutes: c.readMinutes,
        hasLesson: c.hasLesson,
        published: c.status === "published" && c.hasLesson,
        tier: c.tier,
        prose: lesson ? lessonProse(lesson) : "",
      };
    }),
  );
  G.__dcSearch = { index, stamp };
  return index;
}

export function searchCorpus(query: string, limit = 20) {
  return runSearch(getSearchIndex(), query, limit);
}

/** Walks prerequisite edges depth-first to produce a reading order. */
export function prerequisiteChain(slug: string, seen = new Set<string>()): ConceptIndexEntry[] {
  const { bySlug } = getCorpus();
  const c = bySlug.get(slug);
  if (!c || seen.has(slug)) return [];
  seen.add(slug);
  const out: ConceptIndexEntry[] = [];
  for (const e of c.edges.filter((e) => e.kind === "prerequisite")) {
    out.push(...prerequisiteChain(e.slug, seen));
    const target = bySlug.get(e.slug);
    if (target && !out.includes(target)) out.push(target);
  }
  return out;
}
