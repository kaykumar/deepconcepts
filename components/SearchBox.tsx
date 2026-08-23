"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface Hit {
  slug: string;
  title: string;
  technology: string;
  misconception: string;
  summary: string;
  hasLesson: boolean;
  readMinutes: number;
  expanded: string[];
}

/**
 * Instant search in the masthead. Queries are usually symptoms rather than
 * concept names, so results lead with the misconception — that is the line
 * that tells a reader "yes, this is my problem".
 */
export default function SearchBox({
  hero = false,
  placeholder = "Describe the symptom…",
}: {
  /** Large, centred variant for the landing page. */
  hero?: boolean;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        setHits(data.hits ?? []);
        setActive(0);
        setOpen(true);
      } catch {
        /* aborted */
      }
    }, 110);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const hotkey = (e: KeyboardEvent) => {
      // "/" focuses search, the convention on documentation sites.
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", hotkey);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", hotkey);
    };
  }, []);

  function go(slug: string) {
    setOpen(false);
    setQ("");
    router.push(`/c/${slug}`);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open || hits.length === 0) {
      if (e.key === "Enter" && q.trim()) router.push(`/search?q=${encodeURIComponent(q)}`);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % hits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + hits.length) % hits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(hits[active].slug);
    }
  }

  return (
    <div className={hero ? "searchbox searchbox--hero" : "searchbox"} ref={box}>
      <input
        ref={input}
        type="search"
        value={q}
        placeholder={placeholder}
        autoFocus={hero}
        aria-label="Search concepts by symptom or name"
        autoComplete="off"
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => hits.length && setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {open && hits.length > 0 ? (
        <ul className="searchresults" role="listbox">
          {hits.map((h, i) => (
            <li key={h.slug}>
              <button
                type="button"
                role="option"
                aria-selected={i === active}
                data-active={i === active ? "1" : undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(h.slug)}
              >
                <span className="sr-top">
                  <b>{h.title}</b>
                  <em>{h.hasLesson ? `${h.technology} · ${h.readMinutes} min` : "queued"}</em>
                </span>
                {h.misconception || h.summary ? (
                  <span className="sr-mis">{h.misconception || h.summary}</span>
                ) : null}
              </button>
            </li>
          ))}
          <li className="sr-all">
            <button type="button" onClick={() => router.push(`/search?q=${encodeURIComponent(q)}`)}>
              All results for “{q}” →
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
