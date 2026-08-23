import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { currentUser, signOut } from "@/lib/auth.ts";
import { isMember, readSlugs, setMembership } from "@/lib/db.ts";
import { PRICE_LABEL, localBillingAllowed, stripeConfigured } from "@/lib/billing.ts";
import { getCorpus } from "@/lib/content/store.ts";

export const metadata: Metadata = {
  robots: { index: false, follow: false }, title: "Account" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ upgraded?: string; error?: string }>;
}) {
  const { upgraded, error } = await searchParams;
  const user = await currentUser();
  if (!user) redirect("/signin?next=/account");

  const member = isMember(user);
  const corpus = getCorpus();
  const read = readSlugs(user.id);
  const readable = corpus.published.filter((c) => read.has(c.slug)).length;

  async function leave() {
    "use server";
    await signOut();
    redirect("/");
  }

  /** Local-only switch so the gating can be exercised without Stripe keys. */
  async function grantLocally() {
    "use server";
    if (!localBillingAllowed()) return;
    const u = await currentUser();
    if (!u) return;
    setMembership(u.id, { tier: "pro", periodEnd: null });
    redirect("/account?upgraded=1");
  }

  return (
    <div className="shell" style={{ paddingTop: "4rem", maxWidth: "56rem" }}>
      <p className="eyebrow">Account</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.4rem)", margin: "0 0 0.5rem" }}>
        {user.email}
      </h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        {member ? "Subscribed" : "Free account"} · {readable} of{" "}
        {corpus.published.length} lessons marked read
      </p>

      {upgraded ? (
        <p className="notice" style={{ marginTop: "1.5rem" }}>
          Subscription active. Every gated lesson is open.
        </p>
      ) : null}
      {error ? (
        <p className="notice" style={{ marginTop: "1.5rem" }}>
          {error}
        </p>
      ) : null}

      <section
        style={{
          marginTop: "2.5rem",
          border: "1px solid var(--rule)",
          borderRadius: 2,
          padding: "1.5rem",
          background: "var(--surface)",
        }}
      >
        {member ? (
          <>
            <h2 style={{ marginTop: 0, fontSize: "1.2rem" }}>Membership</h2>
            <p style={{ color: "var(--muted)" }}>
              {user.period_end
                ? `Access runs to ${new Date(user.period_end * 1000).toLocaleDateString()}.`
                : "Active."}
            </p>
            {stripeConfigured() && user.stripe_customer_id ? (
              <form action="/api/portal" method="post">
                <button className="button button--ghost" type="submit">
                  Manage billing
                </button>
              </form>
            ) : null}
          </>
        ) : (
          <>
            <h2 style={{ marginTop: 0, fontSize: "1.2rem" }}>
              Subscribe — {PRICE_LABEL}
            </h2>
            <p style={{ color: "var(--muted)", maxWidth: "52ch" }}>
              Opens the gated half of every lesson and everything published from
              here on. Cancel any time; access runs to the end of the period you
              paid for.
            </p>
            {stripeConfigured() ? (
              <form action="/api/checkout" method="post">
                <button className="button" type="submit">
                  Subscribe
                </button>
              </form>
            ) : localBillingAllowed() ? (
              <>
                <p className="notice" style={{ maxWidth: "52ch" }}>
                  Stripe is not configured, so this is running in local billing
                  mode. Set <code>STRIPE_SECRET_KEY</code> and{" "}
                  <code>STRIPE_PRICE_ID</code> to take real payments — see{" "}
                  <code>.env.example</code>.
                </p>
                <form action={grantLocally}>
                  <button className="button" type="submit">
                    Grant access locally
                  </button>
                </form>
              </>
            ) : (
              <p className="notice">
                Payments are not configured on this deployment yet.
              </p>
            )}
          </>
        )}
      </section>

      <section style={{ marginTop: "2.5rem" }}>
        <p className="eyebrow">Where you are in the graph</p>
        {readable === 0 ? (
          <p style={{ color: "var(--muted)" }}>
            Nothing marked read yet. <Link href="/c/spark-shuffle">Start with the shuffle</Link>.
          </p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {corpus.published
              .filter((c) => read.has(c.slug))
              .map((c) => (
                <li key={c.slug} style={{ borderTop: "1px solid var(--rule)", padding: "0.7rem 0" }}>
                  <Link href={`/c/${c.slug}`}>{c.title}</Link>
                </li>
              ))}
          </ul>
        )}
      </section>

      <form action={leave} style={{ marginTop: "3rem" }}>
        <button className="button button--ghost" type="submit">
          Sign out
        </button>
      </form>
    </div>
  );
}
