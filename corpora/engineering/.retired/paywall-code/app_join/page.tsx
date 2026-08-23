import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthError, signUp, validateCredentials } from "@/lib/auth.ts";
import { PRICE_LABEL } from "@/lib/billing.ts";
import { getCorpus } from "@/lib/content/store.ts";

export const metadata: Metadata = { title: "Join" };

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const published = getCorpus().published.length;

  async function create(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const target = String(formData.get("next") ?? "/account");

    const problem = validateCredentials(email, password);
    if (problem) {
      redirect(`/join?error=${encodeURIComponent(problem)}&next=${encodeURIComponent(target)}`);
    }
    try {
      await signUp(email, password);
    } catch (e) {
      const message = e instanceof AuthError ? e.message : "Could not create that account.";
      redirect(`/join?error=${encodeURIComponent(message)}&next=${encodeURIComponent(target)}`);
    }
    redirect(target);
  }

  return (
    <div className="shell" style={{ paddingTop: "4rem", maxWidth: "56rem" }}>
      <p className="eyebrow">Create an account</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.4rem)", margin: "0 0 1rem", maxWidth: "20ch" }}>
        {PRICE_LABEL}, {published} lessons, cancel whenever
      </h1>
      <p style={{ color: "var(--muted)", maxWidth: "58ch" }}>
        An account is free. Subscribing unlocks the gated half of every lesson —
        the thresholds, the failure cases, and how to read the mechanism in a
        real system. You can subscribe now or after you have read more.
      </p>

      <form action={create} className="form" style={{ marginTop: "2.5rem" }}>
        <input type="hidden" name="next" value={next ?? "/account"} />
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password — 10 characters or more</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
          />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        <button className="button" type="submit">
          Create account
        </button>
      </form>

      <p style={{ marginTop: "2rem", color: "var(--muted)", fontSize: "0.9rem" }}>
        Already have one? <Link href="/signin">Sign in</Link>.
      </p>
    </div>
  );
}
