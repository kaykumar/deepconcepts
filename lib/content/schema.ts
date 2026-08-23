/**
 * The concept record. This is the unit of classification (component 2) and the
 * node type of the learning graph. One JSON file per concept in content/concepts/.
 *
 * Records are written by local Claude Code agents (see .claude/skills/) and are
 * validated by scripts/content-build.mjs before anything is served.
 */

export const TECHNOLOGIES = [
  "Spark",
  "Kafka",
  "Postgres",
  "Kubernetes",
  "Networking",
  "LLM internals",
  "Distributed systems",
  "Storage",
  "Observability",
  "Databricks",
  "RAG",
  "Graph RAG",
  "Security",
  "Agentic Security",
  "Linux kernel",
] as const;

export type Technology = (typeof TECHNOLOGIES)[number];

/** Slug prefixes that reliably name their technology, longest first. */
const TECH_PREFIXES: [string, Technology][] = [
  ["databricks-", "Databricks"],
  ["graphrag-", "Graph RAG"],
  ["rag-", "RAG"],
  ["agentsec-", "Agentic Security"],
  ["ebpf-", "Linux kernel"],
  ["kernel-", "Linux kernel"],
  ["sec-", "Security"],
  ["spark-", "Spark"],
  ["kafka-", "Kafka"],
  ["postgres-", "Postgres"],
  ["pg-", "Postgres"],
  ["k8s-", "Kubernetes"],
  ["kubernetes-", "Kubernetes"],
  ["tcp-", "Networking"],
  ["dns-", "Networking"],
  ["http-", "Networking"],
  ["llm-", "LLM internals"],
  ["raft-", "Distributed systems"],
  ["paxos-", "Distributed systems"],
];

/**
 * Best guess at the technology for an auto-created stub. Inheriting it from
 * whichever lesson happened to link first files Kafka concepts under Spark, so
 * the slug wins when it says something definite.
 */
export function guessTechnology(slug: string, fallback?: string): Technology {
  for (const [prefix, tech] of TECH_PREFIXES) {
    if (slug.startsWith(prefix)) return tech;
  }
  if (fallback && TECHNOLOGIES.includes(fallback as Technology)) {
    return fallback as Technology;
  }
  return "Distributed systems";
}

/** Where a concept sits in its technology's own architecture, coarse to fine. */
export type Subsystem = string[]; // e.g. ["execution", "shuffle"]

export const STATUSES = [
  /** Surfaced by discovery, nothing written yet. Renders as a stub page. */
  "queued",
  /** A human or agent is working on it. Renders as a stub page. */
  "drafting",
  /** Lesson exists but has not passed the quality gate. Hidden from the catalog. */
  "review",
  /** Live. */
  "published",
] as const;

export type Status = (typeof STATUSES)[number];

/** Edge types in the concept web. `prerequisite` is the learning-order edge. */
export const EDGE_KINDS = [
  /** You must understand the target before this concept makes sense. */
  "prerequisite",
  /** This lesson refers to the target in passing. Created automatically from [[links]]. */
  "mentions",
  /** The target is commonly confused with this concept. */
  "contrasts-with",
  /** This concept is a component of the target. */
  "part-of",
  /** Natural thing to read next. */
  "next",
] as const;

export type EdgeKind = (typeof EDGE_KINDS)[number];

export interface Edge {
  slug: string;
  kind: EdgeKind;
  /** Why this edge exists, shown on hover in the graph view. */
  note?: string;
}

/** Evidence that engineers actually struggle with this (component 1 output). */
export interface Evidence {
  url: string;
  source:
    | "stackoverflow"
    | "reddit"
    | "hackernews"
    | "github"
    | "blog"
    | "docs"
    | "mailing-list"
    | "other";
  /** Raw difficulty signal, verbatim: "1,284 votes", "62 comments", "asked 40x". */
  signal: string;
  /** Numeric form of the signal where one exists, for ranking. */
  weight?: number;
  /** What this source shows about the confusion. One sentence. */
  note: string;
  capturedAt: string; // ISO date
}

export interface Concept {
  /** Stable URL slug. Never change it once published. */
  slug: string;
  title: string;
  /**
   * Every other name people use for this: abbreviations, config keys, error
   * strings. Used to resolve [[links]] and to lint for unlinked mentions.
   */
  aliases: string[];

  technology: Technology;
  subsystem: Subsystem;
  /** 1 = a competent junior gets it; 5 = senior engineers get it wrong in production. */
  difficulty: 1 | 2 | 3 | 4 | 5;
  readMinutes: number;

  status: Status;
  /** Gating tier. `free` lessons are readable in full without an account. */
  tier: "free" | "pro";

  /** One sentence: what the mechanism actually is. Shown in cards and hover previews. */
  summary: string;
  /**
   * The specific wrong belief this lesson exists to break. Not "shuffle is
   * confusing" — "people think repartition() fixes skew, it just moves it."
   * This is the reason the concept is on the site at all.
   */
  misconception: string;

  /**
   * What a person actually types when they hit this: error strings, log lines,
   * and plain-language descriptions of the symptom. This is what makes search
   * work for someone who does not yet know the name of their problem — which is
   * the whole situation these lessons exist for.
   */
  symptoms?: string[];

  edges: Edge[];
  evidence: Evidence[];

  discoveredAt: string; // ISO date
  publishedAt?: string; // ISO date
  /** Set by the quality gate (component 4). */
  review?: {
    passedAt: string;
    reviewer: string;
    accuracyNotes?: string;
  };
}

/** Derived, written by the content build. Never hand-edit. */
export interface ConceptIndexEntry extends Concept {
  hasLesson: boolean;
  /** Concepts that link here, i.e. inbound edges. Powers back-navigation. */
  backlinks: Edge[];
  /**
   * How many published lessons point at this concept. For stubs this is the
   * write-next priority signal: high demand, no lesson.
   */
  demand: number;
}

// --- validation -------------------------------------------------------------

export interface Problem {
  file: string;
  level: "error" | "warn";
  message: string;
}

const ISO = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function validateConcept(raw: unknown, file: string): Problem[] {
  const p: Problem[] = [];
  const err = (m: string) => p.push({ file, level: "error", message: m });
  const warn = (m: string) => p.push({ file, level: "warn", message: m });

  if (typeof raw !== "object" || raw === null) {
    err("not a JSON object");
    return p;
  }
  const c = raw as Record<string, unknown>;

  if (typeof c.slug !== "string" || !SLUG.test(c.slug)) {
    err("slug must be kebab-case, e.g. spark-shuffle");
  }
  if (typeof c.title !== "string" || !c.title.trim()) err("title is required");
  if (!Array.isArray(c.aliases)) err("aliases must be an array (use [] if none)");

  if (!TECHNOLOGIES.includes(c.technology as Technology)) {
    err(`technology must be one of: ${TECHNOLOGIES.join(", ")}`);
  }
  if (!Array.isArray(c.subsystem) || c.subsystem.length === 0) {
    err('subsystem must be a non-empty path, e.g. ["execution", "shuffle"]');
  }
  if (typeof c.difficulty !== "number" || c.difficulty < 1 || c.difficulty > 5) {
    err("difficulty must be 1-5");
  }
  // Unwritten concepts have no read time yet, so 0 is the honest value.
  if (typeof c.readMinutes !== "number" || c.readMinutes < 0) {
    err("readMinutes must be a number");
  } else if (c.readMinutes === 0 && c.status === "published") {
    err("published lessons need a readMinutes estimate");
  }
  if (!STATUSES.includes(c.status as Status)) {
    err(`status must be one of: ${STATUSES.join(", ")}`);
  }
  if (c.tier !== "free" && c.tier !== "pro") err('tier must be "free" or "pro"');

  // A queued concept is a placeholder the graph created; it has no prose yet
  // and saying so on every build would drown the signal.
  if (c.status !== "queued") {
    const needsProse = c.status === "review" || c.status === "published";
    const proseLevel = needsProse ? err : warn;
    if (typeof c.summary !== "string" || c.summary.length < 20) {
      proseLevel("summary must be a real sentence");
    }
    if (typeof c.misconception !== "string" || c.misconception.length < 20) {
      proseLevel("misconception must name a specific wrong belief, not a topic");
    }
  }

  if (!Array.isArray(c.edges)) {
    err("edges must be an array");
  } else {
    for (const e of c.edges as Edge[]) {
      if (!e || typeof e.slug !== "string" || !SLUG.test(e.slug)) {
        err(`edge has a bad slug: ${JSON.stringify(e)}`);
      }
      if (!EDGE_KINDS.includes(e?.kind)) {
        err(`edge kind must be one of: ${EDGE_KINDS.join(", ")}`);
      }
    }
  }

  if (!Array.isArray(c.evidence)) {
    err("evidence must be an array");
  } else {
    const ev = c.evidence as Evidence[];
    if (c.status === "published" && ev.length === 0) {
      warn("published with no evidence — why is this concept on the site?");
    }
    for (const e of ev) {
      if (!e || typeof e.url !== "string" || !/^https?:\/\//.test(e.url)) {
        err(`evidence needs a real URL: ${JSON.stringify(e)}`);
      }
      if (!e?.signal) err(`evidence for ${e?.url} has no difficulty signal`);
      if (e?.capturedAt && !ISO.test(e.capturedAt)) {
        err(`evidence capturedAt must be an ISO date: ${e.capturedAt}`);
      }
    }
  }

  if (typeof c.discoveredAt !== "string" || !ISO.test(c.discoveredAt)) {
    err("discoveredAt must be an ISO date");
  }
  if (c.status === "published" && !c.publishedAt) {
    err("published concepts need publishedAt");
  }
  if (c.status === "published" && !c.review) {
    warn("published without passing the quality gate (no review block)");
  }

  return p;
}
