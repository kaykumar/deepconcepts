"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ConceptPreview } from "@/lib/content/store.ts";

/**
 * Brings a server-rendered lesson to life: runs the simulation scripts after a
 * client-side navigation, and shows what is behind each concept link without a
 * round trip.
 */
export default function LessonRuntime({
  previews,
  scripts,
}: {
  previews: Record<string, ConceptPreview>;
  scripts: string[];
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [card, setCard] = useState<{
    preview: ConceptPreview;
    left: number;
    top: number;
  } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bodyOf = useCallback((): HTMLElement | null => {
    const wrapper = anchor.current?.parentElement;
    return wrapper?.querySelector<HTMLElement>("[data-lesson-body]") ?? null;
  }, []);

  // Start the simulations once the tree is hydrated and the DOM is settled.
  // Each lesson script guards on its own data-ready flag, so a second mount in
  // development is a no-op.
  useEffect(() => {
    const body = bodyOf();
    if (!body || body.dataset.simsStarted) return;
    body.dataset.simsStarted = "1";

    const added: HTMLScriptElement[] = [];
    for (const code of scripts) {
      const el = document.createElement("script");
      el.textContent = code;
      body.appendChild(el);
      added.push(el);
    }
    return () => {
      for (const el of added) el.remove();
      delete body.dataset.simsStarted;
    };
  }, [bodyOf, scripts]);

  const show = useCallback(
    (link: HTMLElement) => {
      const slug = link.dataset.slug;
      const wrapper = anchor.current?.parentElement;
      if (!slug || !wrapper) return;
      const preview = previews[slug];
      if (!preview) return;

      if (hideTimer.current) clearTimeout(hideTimer.current);
      const linkBox = link.getBoundingClientRect();
      const wrapBox = wrapper.getBoundingClientRect();
      const width = Math.min(368, window.innerWidth - 32);
      const maxLeft = Math.max(0, wrapBox.width - width);
      const left = Math.max(0, Math.min(linkBox.left - wrapBox.left, maxLeft));
      setCard({ preview, left, top: linkBox.bottom - wrapBox.top + 8 });
    },
    [previews],
  );

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setCard(null), 140);
  }, []);

  useEffect(() => {
    const body = bodyOf();
    if (!body) return;

    const enter = (e: Event) => {
      const link = (e.target as HTMLElement)?.closest?.(".clink");
      if (link) show(link as HTMLElement);
    };
    const leave = (e: Event) => {
      if ((e.target as HTMLElement)?.closest?.(".clink")) scheduleHide();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCard(null);
    };

    body.addEventListener("mouseover", enter);
    body.addEventListener("mouseout", leave);
    body.addEventListener("focusin", enter);
    body.addEventListener("focusout", leave);
    document.addEventListener("keydown", escape);
    return () => {
      body.removeEventListener("mouseover", enter);
      body.removeEventListener("mouseout", leave);
      body.removeEventListener("focusin", enter);
      body.removeEventListener("focusout", leave);
      document.removeEventListener("keydown", escape);
    };
  }, [bodyOf, show, scheduleHide]);

  return (
    <>
      <span ref={anchor} hidden />
      {card ? (
        <div
          className="hovercard"
          style={{ left: card.left, top: card.top }}
          onMouseEnter={() => {
            if (hideTimer.current) clearTimeout(hideTimer.current);
          }}
          onMouseLeave={scheduleHide}
          role="tooltip"
        >
          <div className="hovercard-top">
            <strong>{card.preview.title}</strong>
            <span className="hovercard-meta">
              <span className="rungs" aria-label={`difficulty ${card.preview.difficulty} of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <i key={n} data-on={n <= card.preview.difficulty ? 1 : 0} />
                ))}
              </span>
              {card.preview.hasLesson ? `${card.preview.readMinutes} min` : "unwritten"}
            </span>
          </div>
          {card.preview.summary ? <p>{card.preview.summary}</p> : null}
          {card.preview.misconception ? (
            <p className="mis">{card.preview.misconception}</p>
          ) : (
            <p className="stub-note">
              Queued, not written yet. The page shows what it will cover and
              where it sits in the graph.
            </p>
          )}
        </div>
      ) : null}
    </>
  );
}
