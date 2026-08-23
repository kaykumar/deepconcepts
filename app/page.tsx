import Link from "next/link";
import type { Metadata } from "next";
import HeroSim from "@/components/HeroSim.tsx";
import { getCorpus } from "@/lib/content/store.ts";
import ConceptCard from "@/components/ConceptCard.tsx";

/**
 * The layout default covers the title, but the homepage needs its own
 * canonical and an Open Graph entry — it is the URL people actually share.
 */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  const corpus = getCorpus();
  const featured = corpus.published.slice(0, 6);
  const queued = corpus.queue.filter((c) => c.demand > 0).slice(0, 4);

  return (
    <div className="shell">
      <section style={{ padding: "3rem 0 0" }}>
        <p className="eyebrow">
          Live · Spark / execution / shuffle · move the control
        </p>
        <HeroSim />

        <div
          style={{
            display: "grid",
            gap: "2rem 4rem",
            gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)",
            alignItems: "start",
            marginTop: "2.5rem",
          }}
          className="hero-copy"
        >
          <div>
            <h1
              style={{
                fontSize: "clamp(1.9rem, 4.6vw, 3rem)",
                margin: 0,
                maxWidth: "18ch",
                lineHeight: 1.15,
              }}
            >
              A stage ends when its slowest task ends.
            </h1>
          </div>
          <div>
            <p style={{ marginTop: 0 }}>
              That sentence is easy to nod at and hard to believe until you have
              moved the slider yourself. Every lesson here works like that: a
              mechanism you operate, with the parameters exposed and the
              consequences visible.
            </p>
            <p style={{ color: "var(--muted)" }}>
              Topics are not chosen by what is fun to draw. They come from where
              engineers are visibly stuck — high-vote questions, threads that
              repeat, docs that leave out the condition that matters — and every
              lesson names the specific misconception it exists to delete.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "1.5rem" }}>
              <Link className="button" href="/c/spark-shuffle">
                Read the shuffle lesson
              </Link>
              <Link className="button button--ghost" href="/graph">
                Where to start
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section style={{ marginTop: "5rem" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: "1rem",
            marginBottom: "1.25rem",
          }}
        >
          <p className="eyebrow" style={{ margin: 0 }}>
            Published
          </p>
          <Link
            href="/graph"
            style={{
              font: "500 0.7rem/1 var(--mono)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--muted)",
            }}
          >
            See how they connect →
          </Link>
        </div>
        <div className="catalog">
          {featured.map((c) => (
            <ConceptCard key={c.slug} concept={c} />
          ))}
        </div>
      </section>

      {queued.length > 0 ? (
        <section style={{ marginTop: "4rem" }}>
          <p className="eyebrow" style={{ marginBottom: "0.5rem" }}>
            Being written next
          </p>
          <p
            style={{
              color: "var(--muted)",
              maxWidth: "62ch",
              marginTop: 0,
              fontSize: "0.92rem",
            }}
          >
            Ordered by how many published lessons already lean on them. When a
            lesson needs a concept that does not exist yet, the link still works
            and the concept joins this queue — the graph decides what gets
            written.
          </p>
          <div className="catalog" style={{ marginTop: "1.25rem" }}>
            {queued.map((c) => (
              <ConceptCard key={c.slug} concept={c} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
