import Link from "next/link";
import { notFound } from "next/navigation";
import { SITE_URL } from "@/app/layout.tsx";
import { SITE } from "@/lib/site.ts";
import type { Metadata } from "next";
import { getCorpus, previewsFor, readLesson, type ConceptIndexEntry } from "@/lib/content/store.ts";
import { resolveLinks, splitAtPaywall } from "@/lib/content/markup.ts";
import LessonBody, { Rungs } from "@/components/LessonBody.tsx";
import ReadNudge from "@/components/ReadNudge.tsx";
import { authEnabled, currentUserId, PROVIDERS } from "@/lib/auth.ts";
import { bookmarkSlugs, getFeedback, readSlugs, type Feedback } from "@/lib/db.ts";
import { submitFeedback, toggleBookmark, toggleRead } from "@/app/actions.ts";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const concept = getCorpus().bySlug.get(slug);
  if (!concept) return { title: "Not found" };

  const live = concept.hasLesson && concept.status === "published";
  // The misconception is the sharpest one-line description this site has — it
  // states what the reader currently believes and is wrong about, which is a
  // far better search snippet than a summary of the topic.
  const description = live
    ? concept.misconception || concept.summary
    : `Not written yet. ${concept.demand > 0 ? `${concept.demand} published lesson${concept.demand === 1 ? "" : "s"} already depend on it.` : "It is in the writing queue."}`;

  return {
    title: concept.title,
    description,
    alternates: { canonical: `/c/${concept.slug}` },
    // A stub, or a lesson pulled back for review, must not be indexed: it
    // advertises a read time for something the reader cannot read.
    robots: live ? undefined : { index: false, follow: true },
    openGraph: {
      type: "article",
      title: concept.title,
      description,
      url: `/c/${concept.slug}`,
      publishedTime: concept.publishedAt ?? undefined,
      section: concept.technology,
      tags: [concept.technology, ...(concept.subsystem ?? [])],
    },
    twitter: { card: "summary_large_image", title: concept.title, description },
  };
}

export default async function ConceptPage({ params }: Params) {
  const { slug } = await params;
  const corpus = getCorpus();
  const concept = corpus.bySlug.get(slug);
  if (!concept) notFound();

  // Setting a record back to `review` is how a reviewer pulls a lesson whose
  // simulation is wrong. That has to actually remove it from the site — before
  // this, an unpublished lesson kept rendering because the HTML still existed.
  // The dev server keeps serving it so reviewers can still verify the page and
  // its paywall split.
  const readable =
    concept.status === "published" || process.env.NODE_ENV !== "production";
  const lesson = concept.hasLesson && readable ? readLesson(slug) : null;

  // Account state. Both sets are empty for a signed-out reader, so nothing
  // below needs to branch on whether accounts are even configured.
  const uid = await currentUserId();
  const [done, saved, feedback] = uid
    ? await Promise.all([readSlugs(uid), bookmarkSlugs(uid), getFeedback(uid, slug)])
    : [new Set<string>(), new Set<string>(), null];

  // Structured data. LearningResource is the accurate type — these are not
  // news articles — and `isAccessibleForFree` plus the paywall marker is
  // Google's documented way to declare gated content without it reading as
  // cloaking, since the crawler sees the same HTML an anonymous reader does.
  const jsonLd = lesson
    ? {
        "@context": "https://schema.org",
        "@type": "LearningResource",
        name: concept.title,
        abstract: concept.misconception || concept.summary,
        url: `${SITE_URL}/c/${concept.slug}`,
        learningResourceType: "Interactive simulation",
        educationalLevel: `Difficulty ${concept.difficulty} of 5`,
        about: [concept.technology, ...(concept.subsystem ?? [])],
        timeRequired: `PT${concept.readMinutes}M`,
        datePublished: concept.publishedAt ?? undefined,
        inLanguage: "en",
        isAccessibleForFree: true,
        author: { "@type": "Person", name: SITE.author, url: SITE.authorUrl },
        publisher: { "@type": "Organization", name: SITE.name, url: SITE_URL },
      }
    : null;

  return (
    <div className="shell">
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <article>
        <header className="lesson-head">
          <p className="eyebrow">
            {concept.technology} / {concept.subsystem.join(" / ")}
          </p>
          <h1>{concept.title}</h1>

          {concept.misconception ? (
            <div className="lesson-misconception">
              <b>The misconception</b>
              <p style={{ margin: 0 }}>{concept.misconception}</p>
            </div>
          ) : null}

          <div className="lesson-meta">
            <span className="tag">
              <Rungs level={concept.difficulty} />
            </span>
            {concept.hasLesson ? (
              <span className="tag">{concept.readMinutes} min</span>
            ) : (
              <span className="tag tag--hot">not written yet</span>
            )}
            {done.has(slug) ? <span className="tag tag--calm">read</span> : null}
            {saved.has(slug) ? <span className="tag">saved</span> : null}
          </div>
        </header>

        {lesson ? (
          <Lesson concept={concept} lesson={lesson} />
        ) : (
          <Stub concept={concept} />
        )}
      </article>

      {uid && lesson ? (
        <div className="reader-actions">
          <form action={toggleRead}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="state" value={done.has(slug) ? "read" : "unread"} />
            <button className="button button--ghost" type="submit">
              {done.has(slug) ? "✓ Read — mark unread" : "Mark as read"}
            </button>
          </form>
          <form action={toggleBookmark}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="state" value={saved.has(slug) ? "saved" : "unsaved"} />
            <button className="button button--ghost" type="submit">
              {saved.has(slug) ? "★ Saved — remove" : "☆ Save for later"}
            </button>
          </form>
        </div>
      ) : null}

      {uid && lesson ? <FeedbackForm slug={slug} existing={feedback} /> : null}

      <Surroundings concept={concept} done={done} />

      {concept.evidence.length > 0 ? <Evidence concept={concept} /> : null}

      {authEnabled && !uid && lesson ? <ReadNudge slug={slug} providers={PROVIDERS} /> : null}
    </div>
  );
}

function Lesson({
  concept,
  lesson,
}: {
  concept: ConceptIndexEntry;
  lesson: string;
}) {
  const corpus = getCorpus();
  // Everything is free. The `<!--PAYWALL-->` marker is still in the lesson
  // files and still splits free from gated for the build's own checks, but
  // both halves are served to everyone.
  const split = splitAtPaywall(lesson);
  const source = split.free + split.gated;

  const { html, refs } = resolveLinks(source, (s) => {
    const t = corpus.bySlug.get(s);
    return Boolean(t?.hasLesson && t.status === "published");
  });

  return <LessonBody html={html} previews={previewsFor(refs)} />;
}


/**
 * A stub is a real page, not a 404. It names what the concept is, shows which
 * lessons are already leaning on it, and is honest that nobody has written it.
 */
function Stub({ concept }: { concept: ConceptIndexEntry }) {
  const corpus = getCorpus();
  // The lessons that sent you here are the reason this page exists, so they are
  // the page's content rather than a footnote under an apology.
  const referrers = concept.backlinks
    .map((b) => corpus.bySlug.get(b.slug))
    .filter((c): c is ConceptIndexEntry => Boolean(c?.hasLesson && c.status === "published"))
    .filter((c, i, all) => all.findIndex((o) => o.slug === c.slug) === i);

  return (
    <div className="lesson-body">
      <section>
        <p className="dc-lede">
          {concept.summary ||
            `${concept.title} is in the graph because written lessons depend on it. Its own explainer is not written yet.`}
        </p>

        {referrers.length > 0 ? (
          <div className="stub-hub">
            <h2>
              {referrers.length === 1
                ? "The lesson that sent you here"
                : "Where this is already explained"}
            </h2>
            <ul>
              {referrers.map((r) => (
                <li key={r.slug}>
                  <Link href={`/c/${r.slug}`}>{r.title}</Link>
                  {r.misconception ? <p>{r.misconception}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          {concept.demand > 0 ? (
            <>
              {concept.demand} published{" "}
              {concept.demand === 1 ? "lesson depends" : "lessons depend"} on this
              concept, which is what moves it up the writing queue. Nothing is
              hidden behind this page — it has not been written.
            </>
          ) : (
            <>
              Nothing published references it yet, so it sits low in the queue.
            </>
          )}
        </p>
      </section>
    </div>
  );
}

function FeedbackForm({ slug, existing }: { slug: string; existing: Feedback | null }) {
  return (
    <section className="feedback">
      <p className="eyebrow" style={{ marginBottom: "0.6rem" }}>
        {existing ? "Your feedback — recorded, edit any time" : "Was this lesson useful?"}
      </p>
      <form action={submitFeedback} className="feedback-form">
        <input type="hidden" name="slug" value={slug} />
        <div className="feedback-choice" role="radiogroup" aria-label="Was this lesson useful?">
          <label>
            <input type="radio" name="helpful" value="yes" defaultChecked={existing?.helpful === true} />
            <span>Yes</span>
          </label>
          <label>
            <input type="radio" name="helpful" value="no" defaultChecked={existing?.helpful === false} />
            <span>No</span>
          </label>
        </div>
        <textarea
          name="body"
          rows={3}
          maxLength={4000}
          placeholder="What was wrong, missing, or unclear? A sentence is plenty."
          defaultValue={existing?.body ?? ""}
          aria-label="Feedback"
        />
        <button className="button button--ghost" type="submit">
          {existing ? "Update feedback" : "Send feedback"}
        </button>
      </form>
      <p className="feedback-note">
        Goes straight to the author, nowhere else. If the lesson is wrong, this
        is how it gets fixed.
      </p>
    </section>
  );
}

function Surroundings({ concept, done }: { concept: ConceptIndexEntry; done: Set<string> }) {
  const corpus = getCorpus();
  const groups: { title: string; note: string; items: { slug: string; note?: string }[] }[] = [
    {
      title: "Read first",
      note: "This lesson assumes them.",
      items: concept.edges.filter((e) => e.kind === "prerequisite"),
    },
    {
      title: "Go next",
      note: "Where this leads.",
      items: concept.edges.filter((e) => e.kind === "next"),
    },
    {
      title: "Commonly confused with",
      note: "Different mechanism, similar symptoms.",
      items: concept.edges.filter((e) => e.kind === "contrasts-with"),
    },
    {
      title: "Referenced by",
      note: "Lessons that link here.",
      items: concept.backlinks.filter(
        (b) => corpus.bySlug.get(b.slug)?.status === "published",
      ),
    },
  ].filter((g) => g.items.length > 0);

  if (groups.length === 0) return null;

  return (
    <nav
      style={{
        marginTop: "4rem",
        borderTop: "1px solid var(--rule)",
        paddingTop: "2rem",
        display: "grid",
        gap: "2.5rem",
        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
      }}
    >
      {groups.map((g) => (
        <div key={g.title}>
          <p className="eyebrow" style={{ marginBottom: "0.35rem" }}>
            {g.title}
          </p>
          <p
            style={{
              margin: "0 0 0.9rem",
              color: "var(--muted)",
              fontSize: "0.82rem",
            }}
          >
            {g.note}
          </p>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {g.items.map((item) => {
              const target = corpus.bySlug.get(item.slug);
              if (!target) return null;
              return (
                <li key={item.slug} style={{ marginBottom: "0.6rem" }}>
                  <Link
                    href={`/c/${item.slug}`}
                    className="clink"
                    data-state={target.hasLesson ? "live" : "stub"}
                  >
                    {target.title}
                  </Link>
                  {done.has(item.slug) ? <span className="read-mark">read</span> : null}
                  {item.note ? (
                    <p
                      style={{
                        margin: "0.2rem 0 0",
                        color: "var(--muted)",
                        fontSize: "0.82rem",
                      }}
                    >
                      {item.note}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Evidence({ concept }: { concept: ConceptIndexEntry }) {
  return (
    <section
      style={{
        marginTop: "3rem",
        borderTop: "1px solid var(--rule)",
        paddingTop: "2rem",
      }}
    >
      <p className="eyebrow">Why this concept is on the site</p>
      <p style={{ color: "var(--muted)", maxWidth: "62ch", fontSize: "0.9rem" }}>
        Topics are chosen from places engineers visibly get stuck, and the sources
        are kept with the lesson so the claim is checkable.
      </p>
      <ul style={{ listStyle: "none", padding: 0, margin: "1.5rem 0 0" }}>
        {concept.evidence.map((e) => (
          <li
            key={e.url}
            style={{
              borderTop: "1px solid var(--rule)",
              padding: "0.85rem 0",
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) auto",
              gap: "0.4rem 1.5rem",
              alignItems: "baseline",
            }}
          >
            <a
              href={e.url}
              rel="noopener nofollow"
              style={{ fontSize: "0.9rem", wordBreak: "break-word" }}
            >
              {e.note}
            </a>
            <span
              style={{
                fontFamily: "var(--mono)",
                fontSize: "0.68rem",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "var(--muted)",
                textAlign: "right",
                whiteSpace: "nowrap",
              }}
            >
              {e.source} · {e.signal}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
