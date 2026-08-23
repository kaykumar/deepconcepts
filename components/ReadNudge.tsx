"use client";

import { useEffect, useState } from "react";
import { signInWith } from "@/app/actions.ts";

const COUNT = "dc.read";
const DISMISSED = "dc.nudge.dismissed";
const AFTER = 3;

/**
 * Counts lessons opened in this browser and, after the third, offers a
 * sign-in — once, dismissable, never blocking. Rendered only when auth is
 * configured and the reader is signed out. Everything lives in
 * localStorage, so a crawler or a reader with storage disabled simply never
 * sees it.
 */
export default function ReadNudge({
  slug,
  providers,
}: {
  slug: string;
  providers: { id: string; label: string }[];
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISSED)) return;
      const seen = new Set<string>(JSON.parse(localStorage.getItem(COUNT) ?? "[]"));
      seen.add(slug);
      localStorage.setItem(COUNT, JSON.stringify([...seen].slice(-50)));
      if (seen.size >= AFTER) setShow(true);
    } catch {
      /* storage unavailable */
    }
  }, [slug]);

  if (!show) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED, "1");
    } catch {
      /* ignore */
    }
    setShow(false);
  }

  return (
    <aside className="nudge" role="status">
      <p>
        <b>That is a few lessons now.</b> Sign in to keep track of what you
        have read and save the ones you want to come back to. Every lesson
        stays free either way.
      </p>
      <div className="nudge-actions">
        {providers.map((p) => (
          <form key={p.id} action={signInWith}>
            <input type="hidden" name="provider" value={p.id} />
            <input type="hidden" name="back" value={`/c/${slug}`} />
            <button type="submit" className="button">
              {p.label}
            </button>
          </form>
        ))}
        <button type="button" className="button button--ghost" onClick={dismiss}>
          Not now
        </button>
      </div>
    </aside>
  );
}
