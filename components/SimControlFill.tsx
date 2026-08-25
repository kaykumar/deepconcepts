"use client";

import { useEffect } from "react";

/**
 * Keeps every simulation slider's --p custom property (0-100 position) in
 * sync with its value, so the CSS track can paint a filled portion. Pure
 * chrome: one delegated listener, an initial scan, and a MutationObserver
 * for sims that arrive via client-side navigation. Nothing here changes
 * simulation state, and the replay harness never runs it — a sim must not
 * depend on it.
 */
export default function SimControlFill() {
  useEffect(() => {
    const set = (el: HTMLInputElement) => {
      const min = parseFloat(el.min || "0");
      const max = parseFloat(el.max || "100");
      const v = parseFloat(el.value);
      const p = max > min ? ((v - min) / (max - min)) * 100 : 0;
      el.style.setProperty("--p", String(p));
    };
    const scan = (root: ParentNode) => {
      root.querySelectorAll<HTMLInputElement>(".dc-sim input[type=range]").forEach(set);
    };
    const onInput = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLInputElement && t.type === "range" && t.closest(".dc-sim")) set(t);
    };
    scan(document);
    document.addEventListener("input", onInput, true);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n instanceof Element && (n.matches(".dc-sim") || n.querySelector?.(".dc-sim"))) {
            scan(n);
          }
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("input", onInput, true);
      mo.disconnect();
    };
  }, []);
  return null;
}
