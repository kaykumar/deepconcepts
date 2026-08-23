import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authEnabled, currentUserId } from "@/lib/auth.ts";
import { bookmarkSlugs, getUser, readSlugs } from "@/lib/db.ts";
import { getCorpus, type ConceptIndexEntry } from "@/lib/content/store.ts";
import ConceptCard from "@/components/ConceptCard.tsx";
import { setEmailOptIn } from "@/app/actions.ts";
import SignInButtons from "@/components/SignInButtons.tsx";

export const metadata: Metadata = {
  title: "Your reading",
  robots: { index: false, follow: false },
};

export default async function MePage() {
  if (!authEnabled) redirect("/");
  const uid = await currentUserId();

  if (!uid) {
    return (
      <div className="shell prose-page" style={{ paddingTop: "3.5rem" }}>
        <p className="eyebrow">Your reading</p>
        <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", margin: "0 0 1rem" }}>
          Sign in to keep track
        </h1>
        <p style={{ color: "var(--muted)", maxWidth: "52ch" }}>
          An account remembers which lessons you have read and which you saved
          for later. Every lesson is free with or without one.
        </p>
        <SignInButtons back="/me" />
      </div>
    );
  }

  const [user, done, saved] = await Promise.all([getUser(uid), readSlugs(uid), bookmarkSlugs(uid)]);
  const corpus = getCorpus();
  const pick = (set: Set<string>): ConceptIndexEntry[] =>
    [...set].map((s) => corpus.bySlug.get(s)).filter((c): c is ConceptIndexEntry => Boolean(c));
  const readList = pick(done);
  const savedList = pick(saved);

  // Progress per system: read / written, for the systems the reader has touched.
  const bySystem = new Map<string, { read: number; total: number }>();
  for (const c of corpus.published) {
    const b = bySystem.get(c.technology) ?? { read: 0, total: 0 };
    b.total++;
    if (done.has(c.slug)) b.read++;
    bySystem.set(c.technology, b);
  }
  const touched = [...bySystem.entries()].filter(([, b]) => b.read > 0).sort((a, b) => b[1].read - a[1].read);

  return (
    <div className="shell" style={{ paddingTop: "3.5rem" }}>
      <p className="eyebrow">Your reading</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", margin: "0 0 0.5rem" }}>
        {user?.name ?? user?.email ?? "You"}
      </h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        {readList.length} read · {savedList.length} saved · {corpus.published.length} published
      </p>

      {touched.length > 0 ? (
        <section style={{ marginTop: "2rem" }}>
          <p className="eyebrow">Progress by system</p>
          <ul className="progress-list">
            {touched.map(([tech, b]) => (
              <li key={tech}>
                <Link href={`/graph?tech=${encodeURIComponent(tech)}`}>{tech}</Link>
                <span className="progress-bar" aria-hidden="true">
                  <i style={{ width: `${Math.round((100 * b.read) / b.total)}%` }} />
                </span>
                <span className="progress-n">
                  {b.read} / {b.total}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section style={{ marginTop: "3rem" }}>
        <p className="eyebrow">Saved for later</p>
        {savedList.length ? (
          <div className="catalog">
            {savedList.map((c) => (
              <ConceptCard key={c.slug} concept={c} />
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>
            Nothing saved yet. The <b>Save for later</b> button sits under every lesson.
          </p>
        )}
      </section>

      <section style={{ marginTop: "3rem" }}>
        <p className="eyebrow">Read</p>
        {readList.length ? (
          <div className="catalog">
            {readList.map((c) => (
              <ConceptCard key={c.slug} concept={c} />
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)" }}>
            Nothing marked read yet. Start with the{" "}
            <Link href="/graph">reading order</Link>.
          </p>
        )}
      </section>

      <section style={{ marginTop: "3rem", marginBottom: "3rem" }}>
        <p className="eyebrow">Email</p>
        <form action={setEmailOptIn} className="optin">
          <input type="hidden" name="wants" value={user?.wantsEmail ? "0" : "1"} />
          <p style={{ margin: 0, color: "var(--muted)", maxWidth: "52ch" }}>
            {user?.wantsEmail
              ? "You will hear about new lessons. No more than one mail a month."
              : "Get a mail when new lessons are published — at most one a month, nothing else."}
          </p>
          <button className="button button--ghost" type="submit">
            {user?.wantsEmail ? "Stop emails" : "Email me about new lessons"}
          </button>
        </form>
      </section>
    </div>
  );
}
