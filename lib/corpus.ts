/**
 * Corpus selection. One engine, several bodies of content.
 *
 * A corpus is a directory under corpora/ holding everything subject-specific:
 *
 *   corpora/<id>/
 *     corpus.json    subjects, slug prefixes, site identity, example queries
 *     concepts/      one JSON record per concept
 *     lessons/       one HTML fragment per written lesson
 *     .index/        build outputs (queue.json etc.)
 *
 * The engine — build checks, the [[link]] web, reading order, search, accounts,
 * the replay harness — never mentions a subject by name; everything it needs
 * comes from here. Select with CORPUS=<id> (default: engineering), set per
 * deployment, so the same repo serves deepconcepts.dev and the physics site.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface Subject {
  /** Display name, e.g. "Postgres" or "Mechanics". */
  name: string;
  /** One line for the landing-page tile, in the reader's words. */
  blurb?: string;
  /** Slug prefixes that reliably name this subject, e.g. ["mech-"]. */
  prefixes?: string[];
}

export interface CorpusConfig {
  site: {
    name: string;
    tagline: string;
    /** Site-wide meta description; also the OG description. */
    description: string;
    /** Small line above the landing headline. */
    heroEyebrow: string;
    /** Landing headline. */
    heroTitle: string;
    /** Landing lede paragraph, plain text. */
    heroLede: string;
    /** First line of the footer. */
    footer: string;
    /** Google Analytics measurement id; empty disables the tag. */
    gaId?: string;
    /** The three "what a lesson is" pillars on the landing page. */
    pillars: { title: string; body: string }[];
    /** Search voice: masthead placeholder, hero placeholder, /search heading and intro ({n} = concept count). */
    search: { short: string; long: string; title: string; intro: string };
    /** About-page copy. The free/author tail sections are shared across corpora. */
    about: {
      title: string;
      lede: string;
      sections: { h: string; ps?: string[]; list?: { lead: string; body: string }[] }[];
    };
  };
  subjects: Subject[];
  /** Subject for a stub whose slug matches no prefix. */
  fallbackSubject: string;
  /** Example queries shown under the landing search box. Each should hit a real lesson. */
  try: string[];
  /** Slug of the lesson demoed on the landing page, when the corpus has one wired. */
  demoLesson?: string;
  /**
   * Show landing tiles for subjects with only queued concepts. On while a
   * corpus is being built out (the queue IS the site); off once mature, where
   * an empty subject tile is a dead end.
   */
  showQueuedSubjects?: boolean;
}

export const CORPUS_ID = process.env.CORPUS ?? "engineering";
export const CORPUS_ROOT = join(process.cwd(), "corpora", CORPUS_ID);

function load(): CorpusConfig {
  const raw = JSON.parse(readFileSync(join(CORPUS_ROOT, "corpus.json"), "utf8"));
  if (!raw?.site?.name || !Array.isArray(raw.subjects) || raw.subjects.length === 0) {
    throw new Error(`corpora/${CORPUS_ID}/corpus.json is missing site.name or subjects`);
  }
  return raw as CorpusConfig;
}

export const CORPUS: CorpusConfig = load();
