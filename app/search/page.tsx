import Link from "next/link";
import type { Metadata } from "next";
import { searchCorpus, getCorpus } from "@/lib/content/store.ts";
import { Rungs } from "@/components/LessonBody.tsx";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Search",
  description: "Find a concept by the symptom, not by its name.",
};

/** Queries a reader is likely to arrive with, drawn from what the corpus covers. */
const EXAMPLES = [
  "job stuck at 99%",
  "table not shrinking after delete",
  "throttled at low cpu usage",
  "consumers keep rebalancing",
  "retriever returns the wrong chunk",
  "out of memory at high batch size",
];

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const hits = query.length >= 2 ? searchCorpus(query, 25) : [];
  const total = getCorpus().all.length;

  return (
    <div className="shell" style={{ paddingTop: "3.5rem", maxWidth: "62rem" }}>
      <p className="eyebrow">Search</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", margin: "0 0 1rem", maxWidth: "22ch" }}>
        Find it by the symptom
      </h1>
      <p style={{ color: "var(--muted)", maxWidth: "60ch" }}>
        You do not need the name of the mechanism. Describe what you are seeing —
        the error string, the log line, the thing that is slow — and this searches{" "}
        {total} concepts by the misconceptions and symptoms they were written to
        answer.
      </p>

      <form action="/search" method="get" style={{ margin: "2rem 0 1rem" }}>
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Describe the symptom…"
          aria-label="Search concepts"
          className="search-field"
          autoFocus
        />
      </form>

      {!query ? (
        <div style={{ marginTop: "1.5rem" }}>
          <p className="eyebrow" style={{ marginBottom: "0.75rem" }}>
            Try
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            {EXAMPLES.map((e) => (
              <Link key={e} href={`/search?q=${encodeURIComponent(e)}`} className="tag">
                {e}
              </Link>
            ))}
          </div>
        </div>
      ) : hits.length === 0 ? (
        <p className="notice" style={{ marginTop: "2rem" }}>
          Nothing matched “{query}”. Try the words you would use in a bug report
          rather than the name of the technology, or{" "}
          <Link href="/concepts">browse the catalog</Link>.
        </p>
      ) : (
        <>
          <p
            style={{
              font: "500 0.7rem/1 var(--mono)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--muted)",
              margin: "2rem 0 1rem",
            }}
          >
            {hits.length} {hits.length === 1 ? "match" : "matches"}
          </p>
          <div className="catalog">
            {hits.map(({ doc, expanded }) => (
              <Link key={doc.slug} href={`/c/${doc.slug}`} className={`card${doc.hasLesson ? "" : " card--stub"}`}>
                <h3>{doc.title}</h3>
                <p className="card-summary">
                  {doc.misconception || doc.summary || "Queued. Not written yet."}
                </p>
                {expanded.length > 0 ? (
                  <p
                    style={{
                      gridColumn: 1,
                      margin: 0,
                      font: "500 0.64rem/1.4 var(--mono)",
                      letterSpacing: "0.06em",
                      color: "var(--muted)",
                    }}
                  >
                    also matched on: {expanded.slice(0, 4).join(", ")}
                  </p>
                ) : null}
                <div className="card-meta">
                  <span>{doc.technology}</span>
                  <Rungs level={doc.difficulty} />
                  {doc.hasLesson ? (
                    <span>
                      {doc.readMinutes} min{doc.tier === "free" ? " · free" : ""}
                    </span>
                  ) : (
                    <span style={{ color: "var(--hot)" }}>queued</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
