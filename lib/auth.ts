/**
 * Sign in with Google or LinkedIn, via Auth.js.
 *
 * Sessions are signed cookies (JWT); the database only holds the user row,
 * identities, progress and bookmarks. Auth is enabled only when DATABASE_URL,
 * AUTH_SECRET and at least one provider's id + secret are set; otherwise
 * `authEnabled` is false and the site shows no sign-in at all.
 *
 * The reader never pays for this: every lesson is free whether or not they
 * sign in. An account exists to remember what they have read and bookmarked.
 */

import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import LinkedIn from "next-auth/providers/linkedin";
import { dbConfigured, upsertUser } from "./db.ts";

export type ProviderId = "google" | "linkedin";

/** The providers that have credentials configured, in display order. */
const ALL: { id: ProviderId; label: string; on: boolean }[] = [
  { id: "google", label: "Google", on: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) },
  { id: "linkedin", label: "LinkedIn", on: Boolean(process.env.AUTH_LINKEDIN_ID && process.env.AUTH_LINKEDIN_SECRET) },
];
export const PROVIDERS: { id: ProviderId; label: string }[] = ALL.filter((p) => p.on).map(
  ({ id, label }) => ({ id, label }),
);

export const authEnabled =
  dbConfigured && Boolean(process.env.AUTH_SECRET) && PROVIDERS.length > 0;

export function isProvider(x: unknown): x is ProviderId {
  return PROVIDERS.some((p) => p.id === x);
}

declare module "next-auth" {
  interface Session {
    user: {
      /** Our users.id (as a string — Auth.js types ids as strings), not Google's subject. */
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google, LinkedIn],
  session: { strategy: "jwt" },
  // Railway terminates TLS in front of the app; the Host header is the truth.
  trustHost: true,
  pages: { error: "/" },
  callbacks: {
    async signIn({ account, profile }) {
      if (!authEnabled || !isProvider(account?.provider)) return false;
      if (!profile?.sub || !profile.email) return false;
      return true;
    },
    async jwt({ token, account, profile }) {
      // First sign-in on this session: exchange the provider's subject for our id.
      if (isProvider(account?.provider) && profile?.sub && profile.email) {
        const id = await upsertUser({
          provider: account.provider,
          sub: profile.sub,
          email: profile.email,
          name: profile.name,
          image: typeof profile.picture === "string" ? profile.picture : null,
        });
        token.uid = String(id);
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = String(token.uid ?? "");
      return session;
    },
  },
});

/** The signed-in reader's local id, or null. Never throws, even with auth off. */
export async function currentUserId(): Promise<number | null> {
  if (!authEnabled) return null;
  const s = await auth();
  const id = Number(s?.user?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}
