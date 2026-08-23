import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { signIn } from "@/lib/auth.ts";

export const metadata: Metadata = {
  robots: { index: false, follow: false }, title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;

  async function attempt(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const target = String(formData.get("next") ?? "/account");
    const user = await signIn(email, password);
    if (!user) {
      redirect(
        `/signin?error=${encodeURIComponent("That email and password do not match.")}&next=${encodeURIComponent(target)}`,
      );
    }
    redirect(target);
  }

  return (
    <div className="shell" style={{ paddingTop: "4rem", maxWidth: "56rem" }}>
      <p className="eyebrow">Sign in</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.4rem)", margin: "0 0 2rem" }}>
        Welcome back
      </h1>

      <form action={attempt} className="form">
        <input type="hidden" name="next" value={next ?? "/account"} />
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        <button className="button" type="submit">
          Sign in
        </button>
      </form>

      <p style={{ marginTop: "2rem", color: "var(--muted)", fontSize: "0.9rem" }}>
        No account yet? <Link href="/join">Create one</Link>.
      </p>
    </div>
  );
}
