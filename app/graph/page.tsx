import Link from "next/link";
import type { Metadata } from "next";
import { getCorpus, type ConceptIndexEntry } from "@/lib/content/store.ts";
import { Rungs } from "@/components/LessonBody.tsx";
import { currentUserId } from "@/lib/auth.ts";
import { readSlugs } from "@/lib/db.ts";

export const metadata: Metadata = {
  title: "Reading order",
  description:
    "Every concept arranged by what you need to know first, one path per system. Each step assumes everything above it.",
  alternates: { canonical: "/graph" },
  openGraph: {
    type: "website",
    title: "What to read first, and what it unlocks",
    description:
      "Concepts arranged by prerequisite depth, one reading path per system.",
    url: "/graph",
  },
};

type Query = Record<string, string | string[] | undefined>;

/**
 * A concept's depth is how many prerequisites deep it sits. Depth is reading
 * order: everything at a lower depth is assumed knowledge.
 *
 * The old version of this page drew all 113 nodes and 666 edges as one SVG.
 * Every edge was faithful and the whole thing was unreadable — a hairball
 * answers "how is it all connected", which nobody asks, instead of "what do I
 * read next", which is the only question a reader actually has.
 */
function depthOf(
  slug: string,
  corpus: ReturnType<typeof getCorpus>,
  memo = new Map<string, number>(),
  guard = new Set<string>(),
): number {
  if (memo.has(slug)) return memo.get(slug)!;
  if (guard.has(slug)) return 0;
  guard.add(slug);
  const c = corpus.bySlug.get(slug);
  const prereqs = c?.edges.filter((e) => e.kind === "prerequisite") ?? [];
  const d = prereqs.length
    ? 1 + Math.max(...prereqs.map((e) => depthOf(e.slug, corpus, memo, guard)))
    : 0;
  guard.delete(slug);
  memo.set(slug, d);
  return d;
}

const STEP_LABEL = [
  "Start here — nothing else assumed",
  "Next — one layer of assumed knowledge",
  "Then",
  "Deeper",
  "Deepest",
];

export default async function GraphPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const q = await searchParams;
  const corpus = getCorpus();
  const memo = new Map<string, number>();

  const uid = await currentUserId();
  const done = uid ? await readSlugs(uid) : new Set<string>();

  const written = (c: ConceptIndexEntry) =>
    c.hasLesson && c.status === "published";

  const technologies = [...new Set(corpus.all.map((c) => c.technology))].sort();
  const raw = q.tech;
  const picked =
    typeof raw === "string" && technologies.some((t) => t === raw) ? raw : null;

  // Without a system chosen, showing all 113 concepts interleaved is the same
  // wall of text the old hairball was, in a different shape. The landing view
  // shows only the entry points — the concepts that assume nothing — and sends
  // the reader to a single system for the rest.
  const inScope = picked
    ? corpus.all.filter((c) => c.technology === picked)
    : corpus.all.filter((c) => depthOf(c.slug, corpus, memo) === 0);

  // Group by depth, then by technology inside each depth when showing everything.
  const byDepth = new Map<number, ConceptIndexEntry[]>();
  for (const c of inScope) {
    const d = Math.min(depthOf(c.slug, corpus, memo), STEP_LABEL.length - 1);
    if (!byDepth.has(d)) byDepth.set(d, []);
    byDepth.get(d)!.push(c);
  }
  const depths = [...byDepth.keys()].sort((a, b) => a - b);


  return (
    <div className="shell" style={{ paddingTop: "3.5rem" }}>
      <p className="eyebrow">Reading order</p>
      <h1
        style={{
          fontSize: "clamp(1.8rem, 4vw, 2.6rem)",
          margin: "0 0 1rem",
          maxWidth: "26ch",
        }}
      >
        What to read first, and what it unlocks
      </h1>
      <p style={{ color: "var(--muted)", maxWidth: "62ch" }}>
        {picked
          ? `Each step assumes everything above it. ${inScope.length} concepts in ${picked}.`
          : `These ${inScope.length} concepts assume nothing — any of them is a place to start. Pick a system for the full path through it.`}
        {uid && picked
          ? ` You have read ${inScope.filter((c) => done.has(c.slug)).length} of the ${inScope.filter(written).length} written.`
          : null}
      </p>

      <nav className="path-tabs" aria-label="Choose a system">
        <Link href="/graph" className="facet-option" data-on={picked ? undefined : "1"}>
          <span className="facet-label">Entry points</span>
          <span className="facet-count">
            {corpus.all.filter((c) => depthOf(c.slug, corpus, memo) === 0).length}
          </span>
        </Link>
        {technologies.map((t) => (
          <Link
            key={t}
            href={`/graph?tech=${encodeURIComponent(t)}`}
            className="facet-option"
            data-on={picked === t ? "1" : undefined}
          >
            <span className="facet-label">{t}</span>
            <span className="facet-count">
              {corpus.all.filter((c) => c.technology === t).length}
            </span>
          </Link>
        ))}
      </nav>

      <ol className="path">
        {depths.map((d) => {
          const list = byDepth.get(d)!.sort(
            (a, b) =>
              (picked ? 0 : a.technology.localeCompare(b.technology)) ||
              Number(written(b)) - Number(written(a)) ||
              b.demand - a.demand ||
              a.title.localeCompare(b.title),
          );
          // When every concept in a step waits on the same one thing, saying so
          // once at the top beats repeating it under each row.
          const prereqSets = list.map((c) =>
            c.edges.filter((e) => e.kind === "prerequisite").map((e) => e.slug),
          );
          const shared =
            list.length > 1 &&
            prereqSets.every((p) => p.length === 1 && p[0] === prereqSets[0][0])
              ? corpus.bySlug.get(prereqSets[0][0])
              : null;

          return (
            <li key={d} className="path-step">
              <div className="path-step-head">
                <span className="path-step-n">{d + 1}</span>
                <h2>{STEP_LABEL[d]}</h2>
                <span className="path-step-count">
                  {list.length} concept{list.length === 1 ? "" : "s"}
                </span>
              </div>

              {shared ? (
                <p className="path-shared">
                  All of these follow{" "}
                  <Link href={`/c/${shared.slug}`}>{shared.title}</Link>.
                </p>
              ) : null}

              <ul className="path-list">
                {list.map((c) => {
                  const needs = c.edges
                    .filter((e) => e.kind === "prerequisite")
                    .map((e) => corpus.bySlug.get(e.slug))
                    .filter(Boolean)
                    .slice(0, 3);
                  return (
                    <li
                      key={c.slug}
                      className="path-item"
                      data-written={written(c) ? "1" : undefined}
                      data-read={done.has(c.slug) ? "1" : undefined}
                    >
                      <Link href={`/c/${c.slug}`} className="path-title">
                        {c.title}
                      </Link>
                      {done.has(c.slug) ? <span className="read-mark">read</span> : null}

                      <p className="path-why">
                        {written(c)
                          ? c.misconception || c.summary
                          : c.demand > 0
                            ? `Not written yet — ${c.demand} published lesson${c.demand === 1 ? "" : "s"} already depend${c.demand === 1 ? "s" : ""} on it.`
                            : "Not written yet."}
                      </p>

                      {needs.length > 0 && !shared ? (
                        <p className="path-needs">
                          Read first:{" "}
                          {needs.map((n, i) => (
                            <span key={n!.slug}>
                              {i > 0 ? ", " : ""}
                              <Link href={`/c/${n!.slug}`}>{n!.title}</Link>
                            </span>
                          ))}
                        </p>
                      ) : null}

                      <div className="path-meta">
                        {picked ? null : <span>{c.technology}</span>}
                        <Rungs level={c.difficulty} />
                        {written(c) ? (
                          <span>{c.readMinutes} min</span>
                        ) : (
                          <span style={{ color: "var(--hot)" }}>queued</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>

      <p style={{ marginTop: "2.5rem" }}>
        <Link className="button button--ghost" href="/concepts">
          Browse and filter instead
        </Link>
      </p>
    </div>
  );
}
