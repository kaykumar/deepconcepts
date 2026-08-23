import Link from "next/link";
import type { Metadata } from "next";
import { getCorpus } from "@/lib/content/store.ts";
import { CORPUS } from "@/lib/corpus.ts";
import { SITE } from "@/lib/site.ts";

export const metadata: Metadata = {
  title: "About",
  description: `Why ${SITE.name} exists: ${CORPUS.site.about.lede}`,
  alternates: { canonical: "/about" },
  openGraph: {
    type: "profile",
    title: `About ${SITE.name}`,
    description: CORPUS.site.about.lede,
    url: "/about",
  },
};

export default function AboutPage() {
  const corpus = getCorpus();
  const published = corpus.published.length;
  const technologies = new Set(corpus.all.map((c) => c.technology)).size;
  const about = CORPUS.site.about;

  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: SITE.author,
    url: SITE.authorUrl,
    sameAs: [SITE.github, SITE.linkedin],
  };

  return (
    <div className="shell prose-page" style={{ paddingTop: "3.5rem" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }}
      />
      <p className="eyebrow">About</p>
      <h1
        style={{
          fontSize: "clamp(1.8rem, 4vw, 2.6rem)",
          margin: "0 0 1.25rem",
          maxWidth: "24ch",
        }}
      >
        {about.title}
      </h1>

      <p className="about-lede">{about.lede}</p>

      {about.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.ps?.map((p, i) => <p key={i}>{p}</p>)}
          {s.list ? (
            <ul className="about-list">
              {s.list.map((item) => (
                <li key={item.lead}>
                  <strong>{item.lead}</strong> {item.body}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}

      <h2>Free, all of it</h2>
      <p>
        All {published} {published === 1 ? "lesson is" : "lessons are"} free to
        read, across {technologies} {technologies === 1 ? "subject" : "subjects"}.
        No account, no paywall, no email wall. If something here saves you an
        afternoon, that is the whole point.
      </p>

      <h2>Who made it</h2>
      <p>
        <a href={SITE.authorUrl} rel="me noopener" target="_blank">
          {SITE.author}
        </a>
        . Corrections and arguments are welcome — especially arguments. If a
        lesson is wrong, I would rather know.
      </p>

      <div className="about-links">
        <a className="button button--ghost" href={SITE.github} rel="me noopener" target="_blank">
          GitHub
        </a>
        <a className="button button--ghost" href={SITE.linkedin} rel="me noopener" target="_blank">
          LinkedIn
        </a>
      </div>

      <p style={{ marginTop: "2.5rem" }}>
        <Link className="button" href="/graph">
          Start reading
        </Link>
      </p>
    </div>
  );
}
