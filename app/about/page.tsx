import Link from "next/link";
import type { Metadata } from "next";
import { getCorpus } from "@/lib/content/store.ts";
import { SITE } from "@/lib/site.ts";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why DeepConcepts exists: AI amplifies whatever understanding you bring to it. These are interactive simulations of the mechanisms underneath, so that what you bring is deep. Free to read.",
  alternates: { canonical: "/about" },
  openGraph: {
    type: "profile",
    title: "About DeepConcepts",
    description:
      "AI amplifies whatever understanding you bring to it. Interactive simulations of the mechanisms underneath, so that what you bring is deep.",
    url: "/about",
  },
};

export default function AboutPage() {
  const corpus = getCorpus();
  const published = corpus.published.length;
  const technologies = new Set(corpus.all.map((c) => c.technology)).size;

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
        The same sword, in two different hands
      </h1>

      <p className="about-lede">
        AI is a sword. In a ninja&rsquo;s hands it is decisive; in an
        amateur&rsquo;s it is mostly a danger to the person holding it. Same
        blade, opposite outcomes — and the difference is never the sword. It is
        what the hand already knows.
      </p>

      <h2>Why it exists</h2>
      <p>
        AI has made it cheap to <em>produce</em> a configuration, a query plan,
        a retry policy, a Kubernetes manifest. It has not made it any cheaper
        to know whether the thing produced is right. That judgment comes from
        understanding the mechanism underneath — what the shuffle actually does
        with a skewed key, why <code>VACUUM</code> does not return disk, what a
        consumer group does during the rebalance it was just told to avoid.
      </p>
      <p>
        An engineer with that understanding gets leverage from AI: they ask for
        the right thing, recognise the wrong answer, and catch the condition the
        model left out. An engineer without it gets fluent output they cannot
        evaluate, and finds out in production which kind it was. AI amplifies
        whatever you bring to it. This site is about making sure what you bring
        is deep.
      </p>

      <h2>Mechanisms, not metaphors</h2>
      <p>
        The concepts that cost the most in production are not the ones people
        find hard. They are the ones people believe they already understand.
        Prose is bad at fixing that, because you can nod along to a paragraph
        without ever testing what you believe. A simulation is not so
        forgiving: you change the thing you think matters and the number does
        not move. That is the moment every lesson here is built around.
      </p>
      <p>
        So every lesson is a working model of the real thing — move a
        parameter and watch the mechanism react, including into the states
        where the usual advice stops working. Each one names the specific
        misconception it exists to delete.
      </p>

      <h2>How it is built</h2>
      <ul className="about-list">
        <li>
          <strong>Every claim is checked against a primary source.</strong> The
          project&rsquo;s source code, its RFCs, its papers — never a blog post.
          Blog posts are useful for finding what people get wrong; they do not
          establish what is true.
        </li>
        <li>
          <strong>Every number in the prose is produced by the simulation on
          the page.</strong> Each lesson is replayed instruction by instruction
          and every quoted figure is asserted against the readout the reader
          actually sees at that point.
        </li>
        <li>
          <strong>Where the documentation and the source disagree, the lesson
          says so.</strong> That gap is usually the most valuable thing on the
          page.
        </li>
        <li>
          <strong>Lessons get pulled when they are wrong.</strong> A lesson
          whose simulation contradicts its own argument comes down until it is
          fixed, rather than staying up because it is already published.
        </li>
      </ul>

      <h2>Free, all of it</h2>
      <p>
        All {published} lessons across {technologies} systems are free to read.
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
