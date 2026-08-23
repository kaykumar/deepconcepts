#!/usr/bin/env node
/**
 * Validates the corpus, closes the concept web, and reports what to write next.
 *
 *   npm run content:build   validate, create stubs for dangling links, write index
 *   npm run content:check   validate only, no writes (use in CI and pre-commit)
 *
 * Exit code is non-zero if anything is an error, so a bad lesson cannot ship.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { guessTechnology, validateConcept } from "../lib/content/schema.ts";
import {
  checkLesson,
  extractRefs,
  lintUnlinkedMentions,
  slugToTitle,
} from "../lib/content/markup.ts";

const { CORPUS_ROOT, CORPUS_ID } = await import("../lib/corpus.ts");
const REL = `corpora/${CORPUS_ID}`;
const CONCEPTS = join(CORPUS_ROOT, "concepts");
const LESSONS = join(CORPUS_ROOT, "lessons");
const INDEX = join(CORPUS_ROOT, ".index");
const CHECK_ONLY = process.argv.includes("--check");

const problems = [];
const note = (file, level, message) => problems.push({ file, level, message });

// --- load -------------------------------------------------------------------

mkdirSync(CONCEPTS, { recursive: true });
mkdirSync(LESSONS, { recursive: true });

const concepts = new Map();
for (const f of readdirSync(CONCEPTS).filter((f) => f.endsWith(".json")).sort()) {
  const file = `${REL}/concepts/${f}`;
  let raw;
  try {
    raw = JSON.parse(readFileSync(join(CONCEPTS, f), "utf8"));
  } catch (e) {
    note(file, "error", `invalid JSON: ${e.message}`);
    continue;
  }
  problems.push(...validateConcept(raw, file));
  if (raw?.slug && `${raw.slug}.json` !== f) {
    note(file, "error", `filename must match slug: expected ${raw.slug}.json`);
  }
  if (raw?.slug) {
    if (concepts.has(raw.slug)) note(file, "error", `duplicate slug ${raw.slug}`);
    concepts.set(raw.slug, raw);
  }
}

// Aliases must be unique across the corpus or [[link]] resolution is ambiguous.
const aliasOwner = new Map();
for (const c of concepts.values()) {
  for (const alias of [c.title, ...(c.aliases ?? [])]) {
    const key = String(alias).toLowerCase().trim();
    if (!key) continue;
    const owner = aliasOwner.get(key);
    if (owner && owner !== c.slug) {
      note(
        `${REL}/concepts/${c.slug}.json`,
        "error",
        `alias "${alias}" is already claimed by ${owner}`,
      );
    } else {
      aliasOwner.set(key, c.slug);
    }
  }
}

// --- lessons ----------------------------------------------------------------

const lessonRefs = new Map();
for (const f of readdirSync(LESSONS).filter((f) => f.endsWith(".html")).sort()) {
  const slug = f.replace(/\.html$/, "");
  const file = `${REL}/lessons/${f}`;
  const html = readFileSync(join(LESSONS, f), "utf8");
  const concept = concepts.get(slug);

  if (!concept) {
    note(file, "error", `no concept record — create content/concepts/${slug}.json`);
    continue;
  }
  problems.push(...checkLesson(html, file, { tier: concept.tier ?? "pro" }));
  problems.push(...lintUnlinkedMentions(html, aliasOwner, slug, file));
  lessonRefs.set(slug, extractRefs(html));

  if (concept.status === "published" && extractRefs(html).length === 0) {
    note(
      file,
      "warn",
      "links to no other concept — a lesson with no outbound edges is a dead end in the graph",
    );
  }
}

for (const c of concepts.values()) {
  if (c.status === "published" && !existsSync(join(LESSONS, `${c.slug}.html`))) {
    note(
      `${REL}/concepts/${c.slug}.json`,
      "error",
      "status is published but there is no lesson file",
    );
  }
  // A record handed to the quality gate with no lesson to gate is a writer that
  // died, or set status before writing the file. It was previously invisible:
  // the concept just fell back into the "unwritten" count and nobody noticed.
  // Warn rather than error, because a writer legitimately passes through this
  // state for a moment at hand-off.
  if (c.status === "review" && !existsSync(join(LESSONS, `${c.slug}.html`))) {
    note(
      `${REL}/concepts/${c.slug}.json`,
      "warn",
      "status is review but there is no lesson file — the writer never finished, " +
        "or flipped status early. Nothing for the gate to review.",
    );
  }
}

// --- close the web: every link target gets a record -------------------------

const wanted = new Map(); // slug -> referrers
const want = (slug, from) => {
  if (concepts.has(slug)) return;
  if (!wanted.has(slug)) wanted.set(slug, []);
  wanted.get(slug).push(from);
};

for (const [slug, refs] of lessonRefs) for (const r of refs) want(r, slug);
for (const c of concepts.values()) for (const e of c.edges ?? []) want(e.slug, c.slug);

const created = [];
for (const [slug, referrers] of wanted) {
  const file = join(CONCEPTS, `${slug}.json`);
  if (CHECK_ONLY) {
    note(
      `content/concepts/${slug}.json`,
      "warn",
      `referenced by ${referrers.join(", ")} but has no record — run content:build to stub it`,
    );
    continue;
  }
  const stub = {
    slug,
    title: titleCase(slugToTitle(slug)),
    aliases: [],
    technology: guessTechnology(slug, concepts.get(referrers[0])?.technology),
    subsystem: ["unclassified"],
    difficulty: 3,
    readMinutes: 0,
    status: "queued",
    tier: "pro",
    summary: "",
    misconception: "",
    edges: [],
    evidence: [],
    discoveredAt: today(),
    _stub: {
      reason: "auto-created from an inbound [[link]]",
      referrers,
      hint: "Run the write-lesson skill on this slug. Fill in classification first.",
    },
  };
  writeFileSync(file, JSON.stringify(stub, null, 2) + "\n");
  concepts.set(slug, stub);
  created.push(slug);
}

// --- graph + demand ---------------------------------------------------------

const demand = new Map();
const backlinks = new Map();
for (const c of concepts.values()) {
  const refs = new Set([...(c.edges ?? []).map((e) => e.slug), ...(lessonRefs.get(c.slug) ?? [])]);
  for (const target of refs) {
    if (target === c.slug) continue;
    if (!backlinks.has(target)) backlinks.set(target, []);
    backlinks.get(target).push(c.slug);
    if (c.status === "published") demand.set(target, (demand.get(target) ?? 0) + 1);
  }
}

// A prerequisite cycle means there is no valid reading order.
for (const cycle of findCycles(concepts)) {
  note(
    `content/concepts/${cycle[0]}.json`,
    "error",
    `prerequisite cycle: ${cycle.join(" -> ")}`,
  );
}

const queue = [...concepts.values()]
  .filter((c) => c.status !== "published")
  .map((c) => ({
    slug: c.slug,
    title: c.title,
    status: c.status,
    technology: c.technology,
    demand: demand.get(c.slug) ?? 0,
    referrers: backlinks.get(c.slug) ?? [],
  }))
  .sort((a, b) => b.demand - a.demand || a.slug.localeCompare(b.slug));

if (!CHECK_ONLY) {
  mkdirSync(INDEX, { recursive: true });
  writeFileSync(
    join(INDEX, "graph.json"),
    JSON.stringify(
      {
        builtAt: new Date().toISOString(),
        nodes: [...concepts.values()].map((c) => ({
          slug: c.slug,
          title: c.title,
          technology: c.technology,
          subsystem: c.subsystem,
          difficulty: c.difficulty,
          status: c.status,
          tier: c.tier,
          demand: demand.get(c.slug) ?? 0,
        })),
        edges: [...concepts.values()].flatMap((c) =>
          (c.edges ?? []).map((e) => ({ from: c.slug, to: e.slug, kind: e.kind })),
        ),
      },
      null,
      2,
    ) + "\n",
  );
  writeFileSync(join(INDEX, "queue.json"), JSON.stringify(queue, null, 2) + "\n");
}

// --- report -----------------------------------------------------------------

const errors = problems.filter((p) => p.level === "error");
const warns = problems.filter((p) => p.level === "warn");

for (const p of [...errors, ...warns]) {
  const tag = p.level === "error" ? "ERROR" : " warn";
  console.log(`${tag}  ${p.file}\n        ${p.message}`);
}

const published = [...concepts.values()].filter((c) => c.status === "published").length;
console.log(
  `\n${concepts.size} concepts (${published} published, ${concepts.size - published} unwritten) · ` +
    `${errors.length} errors · ${warns.length} warnings`,
);
if (created.length) {
  console.log(`stubbed from inbound links: ${created.join(", ")}`);
}
if (queue.length && !CHECK_ONLY) {
  const top = queue.slice(0, 5).filter((q) => q.demand > 0);
  if (top.length) {
    console.log("\nwrite next (ranked by inbound links from published lessons):");
    for (const q of top) {
      console.log(`  ${String(q.demand).padStart(2)}x  ${q.slug}  <- ${q.referrers.join(", ")}`);
    }
  }
}

process.exit(errors.length ? 1 : 0);

// --- helpers ----------------------------------------------------------------

function today() {
  return new Date().toISOString().slice(0, 10);
}

function titleCase(s) {
  return s.replace(/\b[a-z]/g, (m) => m.toUpperCase());
}

/** Depth-first cycle detection over prerequisite edges only. */
function findCycles(concepts) {
  const cycles = [];
  const state = new Map();
  const stack = [];

  const visit = (slug) => {
    if (state.get(slug) === "done") return;
    if (state.get(slug) === "open") {
      cycles.push([...stack.slice(stack.indexOf(slug)), slug]);
      return;
    }
    state.set(slug, "open");
    stack.push(slug);
    for (const e of concepts.get(slug)?.edges ?? []) {
      if (e.kind === "prerequisite" && concepts.has(e.slug)) visit(e.slug);
    }
    stack.pop();
    state.set(slug, "done");
  };

  for (const slug of concepts.keys()) visit(slug);
  return cycles;
}
