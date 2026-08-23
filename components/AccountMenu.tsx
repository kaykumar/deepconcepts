import Link from "next/link";
import { auth, authEnabled, PROVIDERS } from "@/lib/auth.ts";
import { signInWith, signOutAction } from "@/app/actions.ts";

/**
 * Masthead account control. Renders nothing at all when auth is not
 * configured, a sign-in button when it is, and the reader's avatar once
 * they are in. Server component: the session is read here, not shipped.
 */
export default async function AccountMenu() {
  if (!authEnabled) return null;
  const session = await auth();
  const user = session?.user;

  if (!user) {
    // One provider: the button signs in directly. Several: it opens a menu.
    if (PROVIDERS.length === 1) {
      return (
        <form action={signInWith} className="account">
          <input type="hidden" name="provider" value={PROVIDERS[0].id} />
          <button type="submit" className="account-signin">
            Sign in
          </button>
        </form>
      );
    }
    return (
      <details className="account">
        <summary className="account-signin">Sign in</summary>
        <div className="account-pop">
          {PROVIDERS.map((p) => (
            <form key={p.id} action={signInWith}>
              <input type="hidden" name="provider" value={p.id} />
              <button type="submit">Continue with {p.label}</button>
            </form>
          ))}
        </div>
      </details>
    );
  }

  const initial = (user.name ?? user.email ?? "?").trim().charAt(0).toUpperCase();
  return (
    <details className="account">
      <summary aria-label="Account menu">
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" width={26} height={26} referrerPolicy="no-referrer" />
        ) : (
          <span className="account-initial">{initial}</span>
        )}
      </summary>
      <div className="account-pop">
        <p className="account-who">
          <b>{user.name ?? "Signed in"}</b>
          <span>{user.email}</span>
        </p>
        <Link href="/me">Your reading</Link>
        <form action={signOutAction}>
          <button type="submit">Sign out</button>
        </form>
      </div>
    </details>
  );
}
