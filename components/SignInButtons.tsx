import { PROVIDERS } from "@/lib/auth.ts";
import { signInWith } from "@/app/actions.ts";

/**
 * One button per configured provider. `back` is where to land afterwards.
 * Server component; safe to drop into any page or the masthead.
 */
export default function SignInButtons({
  back,
  compact = false,
}: {
  back: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "signin signin--compact" : "signin"}>
      {PROVIDERS.map((p) => (
        <form key={p.id} action={signInWith}>
          <input type="hidden" name="provider" value={p.id} />
          <input type="hidden" name="back" value={back} />
          <button type="submit" className={compact ? "account-signin" : "button"}>
            {compact ? `Sign in · ${p.label}` : `Continue with ${p.label}`}
          </button>
        </form>
      ))}
    </div>
  );
}
