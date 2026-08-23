import Link from "next/link";
import type { Metadata } from "next";
import HeroSim from "@/components/HeroSim.tsx";
import SearchBox from "@/components/SearchBox.tsx";
import ConceptCard from "@/components/ConceptCard.tsx";
import { getCorpus, type ConceptIndexEntry } from "@/lib/content/store.ts";
import { CORPUS } from "@/lib/corpus.ts";
import { SITE } from "@/lib/site.ts";

/**
 * The layout default covers the title, but the homepage needs its own
 * canonical and an Open Graph entry — it is the URL people actually share.
 */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/** Example queries under the search box; each resolves to a real lesson. */
const TRY = CORPUS.try;

/** One line per subject, in the reader's words, from the corpus config. */
const BLURB: Record<string, string> = Object.fromEntries(
  CORPUS.subjects.filter((s) => s.blurb).map((s) => [s.name, s.blurb as string]),
);

interface Topic {
  name: string;
  published: number;
  total: number;
  subsystems: string[];
}

function topicsOf(all: ConceptIndexEntry[]): Topic[] {
  const by = new Map<string, { published: number; total: number; subs: Map<string, number> }>();
  for (const c of all) {
    if (!by.has(c.technology)) by.set(c.technology, { published: 0, total: 0, subs: new Map() });
    const b = by.get(c.technology)!;
    b.total++;
    if (c.status === "published" && c.hasLesson) {
      b.published++;
      for (const s of c.subsystem ?? []) b.subs.set(s, (b.subs.get(s) ?? 0) + 1);
    }
  }
  return [...by.entries()]
    .map(([name, b]) => ({
      name,
      published: b.published,
      total: b.total,
      subsystems: [...b.subs.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map((e) => e[0]),
    }))
    .sort((a, b) => b.published - a.published || a.name.localeCompare(b.name));
}

export default function Home() {
  const corpus = getCorpus();
  // A subject with nothing published is a dead end, not a facet — except in a
  // brand-new corpus where nothing is published yet; then the queued tiles ARE
  // the site, and hiding them would render a blank page.
  const anyPublished = corpus.published.length > 0;
  const topics = topicsOf(corpus.all).filter((t) =>
    anyPublished ? t.published > 0 : t.total > 0,
  );
  const published = corpus.published.length;
  // corpus.published is alphabetical; newest first needs the date.
  const recent = [...corpus.published]
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .slice(0, 6);

  return (
    <div className="shell">
      <section className="landing-hero">
        <p className="eyebrow">{CORPUS.site.heroEyebrow}</p>
        <h1>Understand the mechanism. Then hand it to AI.</h1>
        <p className="landing-lede">
          AI is a sword: decisive in a ninja&rsquo;s hands, a danger to an
          amateur&rsquo;s — the blade is the same. What differs is what the hand
          already knows. Every lesson here is a <strong>working model</strong> of
          a real system you can operate, so that what you bring to AI is deep.
        </p>

        <SearchBox hero placeholder="Describe the symptom — the error, the log line, the slow thing" />

        <div className="landing-try">
          <span>Try</span>
          {TRY.map((q) => (
            <Link key={q} href={`/search?q=${encodeURIComponent(q)}`}>
              {q}
            </Link>
          ))}
        </div>

        <div className="landing-stats">
          <div>
            <b>{published}</b>
            lessons
          </div>
          <div>
            <b>{topics.length}</b>
            systems
          </div>
          <div>
            <b>free</b>
            no account
          </div>
        </div>
      </section>

      <section style={{ marginTop: "3rem" }}>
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
            Pick a system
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
            Or follow the reading order →
          </Link>
        </div>
        <div className="topics">
          {topics.map((t) => (
            <Link
              key={t.name}
              href={`/concepts?tech=${encodeURIComponent(t.name)}`}
              className="topic"
            >
              <h3>{t.name}</h3>
              <p>{BLURB[t.name] ?? t.subsystems.join(" · ")}</p>
              <div className="topic-meta">
                <span>
                  <b>{t.published}</b> {t.published === 1 ? "lesson" : "lessons"}
                </span>
                {t.total > t.published ? <span>{t.total - t.published} queued</span> : null}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section style={{ marginTop: "5rem" }}>
        <p className="eyebrow">What a lesson is</p>
        <div className="pillars">
          <div>
            <h3>A mechanism you operate</h3>
            <p>
              Not a diagram of the thing — the thing. Move a parameter and watch
              the system react, including into the states where the usual advice
              stops working.
            </p>
          </div>
          <div>
            <h3>Built around one wrong belief</h3>
            <p>
              Every lesson names the specific misconception it exists to delete.
              The expensive bugs are not in what engineers find hard; they are
              in what engineers are sure they already understand.
            </p>
          </div>
          <div>
            <h3>Checked against the source</h3>
            <p>
              Claims are verified against the project&rsquo;s code, RFCs and
              papers, and every number in the prose is produced by the
              simulation on the page. Lessons that turn out wrong come down.
            </p>
          </div>
        </div>
      </section>

      {CORPUS.demoLesson === "spark-shuffle" ? (
      <section style={{ marginTop: "5rem" }}>
        <p className="eyebrow">
          Try one now · Spark / execution / shuffle · move the control
        </p>
        <HeroSim />
        <div
          style={{
            display: "grid",
            gap: "1.5rem 4rem",
            gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)",
            alignItems: "start",
            marginTop: "2rem",
          }}
          className="hero-copy"
        >
          <h2 style={{ fontSize: "clamp(1.5rem, 3.4vw, 2.2rem)", margin: 0, maxWidth: "18ch", lineHeight: 1.15 }}>
            A stage ends when its slowest task ends.
          </h2>
          <div>
            <p style={{ marginTop: 0, color: "var(--muted)" }}>
              Easy to nod at, hard to believe until you have moved the slider
              yourself. That gap — between agreeing with a sentence and having
              a model of it — is what every lesson here is for.
            </p>
            <Link className="button" href="/c/spark-shuffle">
              Read the full shuffle lesson
            </Link>
          </div>
        </div>
      </section>
      ) : null}

      {recent.length > 0 ? (
      <section style={{ marginTop: "5rem", marginBottom: "2rem" }}>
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
            Recently published
          </p>
          <Link
            href="/concepts"
            style={{
              font: "500 0.7rem/1 var(--mono)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--muted)",
            }}
          >
            All {published} →
          </Link>
        </div>
        <div className="catalog">
          {recent.map((c) => (
            <ConceptCard key={c.slug} concept={c} />
          ))}
        </div>
      </section>
      ) : null}
    </div>
  );
}
