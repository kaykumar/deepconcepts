import Link from "next/link";
import type { Metadata } from "next";
import { getCorpus, type ConceptIndexEntry } from "@/lib/content/store.ts";
import ConceptCard from "@/components/ConceptCard.tsx";

export const metadata: Metadata = {
  title: "Concepts",
  description:
    "Every written lesson, filterable by system, difficulty, length and access. Each line is the specific misconception that lesson exists to delete.",
  // Facet combinations are all subsets of this page; point every one at the
  // unfiltered URL rather than letting them compete as duplicates.
  alternates: { canonical: "/concepts" },
  openGraph: {
    type: "website",
    title: "Every DeepConcepts lesson",
    description:
      "Browse by system, difficulty, length and access. Each line is the misconception that lesson exists to delete.",
    url: "/concepts",
  },
};

type Query = Record<string, string | string[] | undefined>;

/** Search params carry the filter state so a filtered view is a shareable URL. */
function values(q: Query, key: string): string[] {
  const v = q[key];
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

const LENGTHS = [
  { id: "short", label: "Under 10 min", test: (c: ConceptIndexEntry) => c.readMinutes < 10 },
  { id: "medium", label: "10–15 min", test: (c: ConceptIndexEntry) => c.readMinutes >= 10 && c.readMinutes <= 15 },
  { id: "long", label: "Over 15 min", test: (c: ConceptIndexEntry) => c.readMinutes > 15 },
];

const DIFFICULTY_LABEL: Record<number, string> = {
  1: "Introductory",
  2: "Straightforward",
  3: "Involved",
  4: "Hard",
  5: "Senior engineers get this wrong",
};

interface Filters {
  tech: string[];
  level: string[];
  length: string[];
}

function matches(c: ConceptIndexEntry, f: Filters, skip?: keyof Filters): boolean {
  if (skip !== "tech" && f.tech.length && !f.tech.includes(c.technology)) return false;
  if (skip !== "level" && f.level.length && !f.level.includes(String(c.difficulty))) return false;
  if (skip !== "length" && f.length.length) {
    const hit = LENGTHS.some((l) => f.length.includes(l.id) && l.test(c));
    if (!hit) return false;
  }
  return true;
}

/** Toggling a value builds the next URL rather than mutating client state. */
function href(f: Filters, key: keyof Filters, value: string): string {
  const next: Filters = { ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] };
  const params = new URLSearchParams();
  for (const [k, list] of Object.entries(next)) {
    for (const v of list as string[]) params.append(k, v);
  }
  const qs = params.toString();
  return qs ? `/concepts?${qs}` : "/concepts";
}

export default async function ConceptsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const q = await searchParams;
  const f: Filters = {
    tech: values(q, "tech"),
    level: values(q, "level"),
    length: values(q, "length"),
  };
  const active = f.tech.length + f.level.length + f.length.length;

  const corpus = getCorpus();
  const all = corpus.published;
  const results = all.filter((c) => matches(c, f));

  // Each facet's counts ignore its own constraint, so you can always see what
  // adding another value in the same group would bring in.
  const countIn = (skip: keyof Filters) => all.filter((c) => matches(c, f, skip));
  const techPool = countIn("tech");
  const levelPool = countIn("level");
  const lengthPool = countIn("length");

  const technologies = [...new Set(all.map((c) => c.technology))].sort(
    (a, b) =>
      techPool.filter((c) => c.technology === b).length -
        techPool.filter((c) => c.technology === a).length || a.localeCompare(b),
  );

  const queued = corpus.queue.filter((c) => !c.hasLesson && c.demand > 0);

  return (
    <div className="shell" style={{ paddingTop: "3.5rem" }}>
      <p className="eyebrow">The catalog</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", margin: "0 0 1rem", maxWidth: "24ch" }}>
        {all.length} lessons across {technologies.length} systems
      </h1>
      <p style={{ color: "var(--muted)", maxWidth: "62ch" }}>
        Every one is a mechanism you operate. The line under each title is the
        specific misconception that lesson exists to delete.
      </p>

      <div className="browse">
        <aside className="facets" aria-label="Filter lessons">
          <Facet
            title="System"
            options={technologies.map((t) => ({
              id: t,
              label: t,
              count: techPool.filter((c) => c.technology === t).length,
            }))}
            selected={f.tech}
            hrefFor={(v) => href(f, "tech", v)}
          />
          <Facet
            title="Difficulty"
            options={[1, 2, 3, 4, 5]
              .map((n) => ({
                id: String(n),
                label: DIFFICULTY_LABEL[n],
                rungs: n,
                count: levelPool.filter((c) => c.difficulty === n).length,
              }))
              .filter((o) => o.count > 0 || f.level.includes(o.id))}
            selected={f.level}
            hrefFor={(v) => href(f, "level", v)}
          />
          <Facet
            title="Length"
            options={LENGTHS.map((l) => ({
              id: l.id,
              label: l.label,
              count: lengthPool.filter(l.test).length,
            }))}
            selected={f.length}
            hrefFor={(v) => href(f, "length", v)}
          />
          {active > 0 ? (
            <Link href="/concepts" className="facet-clear">
              Clear {active} filter{active === 1 ? "" : "s"}
            </Link>
          ) : null}
        </aside>

        <div>
          <p className="result-count">
            {results.length === all.length
              ? `${all.length} lessons`
              : `${results.length} of ${all.length} lessons`}
          </p>

          {results.length === 0 ? (
            <p className="notice">
              Nothing matches that combination.{" "}
              <Link href="/concepts">Clear the filters</Link> and try a broader one.
            </p>
          ) : (
            <div className="catalog">
              {results.map((c) => (
                <ConceptCard key={c.slug} concept={c} />
              ))}
            </div>
          )}
        </div>
      </div>

      {queued.length > 0 ? (
        <section style={{ marginTop: "4rem" }}>
          <details>
            <summary className="queue-summary">
              The writing queue — {queued.length} concepts the lessons reference
              but nobody has written yet
            </summary>
            <p style={{ color: "var(--muted)", maxWidth: "62ch", fontSize: "0.9rem" }}>
              These exist because a published lesson linked to them, and they are
              ordered by how many lessons depend on each one. That ordering is how
              the corpus decides what gets written next.
            </p>
            <ul className="queue-list">
              {queued.map((c) => (
                <li key={c.slug}>
                  <Link href={`/c/${c.slug}`}>{c.title}</Link>
                  <span>
                    {c.technology} · {c.demand}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  );
}

function Facet({
  title,
  options,
  selected,
  hrefFor,
}: {
  title: string;
  options: { id: string; label: string; count: number; rungs?: number }[];
  selected: string[];
  hrefFor: (value: string) => string;
}) {
  return (
    <section className="facet">
      <h2>{title}</h2>
      <ul>
        {options.map((o) => {
          const on = selected.includes(o.id);
          // A zero-count option that is not active would lead to an empty page.
          const dead = o.count === 0 && !on;
          return (
            <li key={o.id}>
              <Link
                href={hrefFor(o.id)}
                className="facet-option"
                data-on={on ? "1" : undefined}
                data-dead={dead ? "1" : undefined}
                aria-pressed={on}
              >
                <span className="facet-mark" aria-hidden="true" />
                <span className="facet-label">
                  {o.rungs ? (
                    <span className="rungs" style={{ marginRight: "0.4rem" }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} data-on={n <= o.rungs! ? 1 : 0} />
                      ))}
                    </span>
                  ) : null}
                  {o.label}
                </span>
                <span className="facet-count">{o.count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
