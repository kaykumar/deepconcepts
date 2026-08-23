/**
 * Lesson markup: the [[concept]] link syntax, the paywall split, and the
 * checks that keep generated lesson HTML hermetic and style-isolated.
 *
 * Lesson files are plain HTML fragments (no <html>/<head>/<body>). They may
 * contain <style> and <script>, both of which are subject to the rules below.
 */

import type { Problem } from "./schema.ts";

/** Everything before this marker is readable without a subscription. */
export const PAYWALL_MARKER = "<!--PAYWALL-->";

/** Required class prefix for anything a lesson styles. Keeps CSS out of the app. */
export const SCOPE_PREFIX = "dc-";

export interface ResolvedLesson {
  html: string;
  /** Slugs this lesson links to, in first-appearance order. */
  refs: string[];
}

const LINK = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

/**
 * Turn [[spark-aqe|adaptive query execution]] into a real anchor.
 *
 * Links always resolve. If the target has no lesson yet the anchor still points
 * at /c/<slug>, which renders a stub page — the web is never broken, and the
 * inbound link becomes the signal that the stub is worth writing.
 */
export function resolveLinks(
  html: string,
  isPublished: (slug: string) => boolean,
): ResolvedLesson {
  const refs: string[] = [];
  const out = html.replace(LINK, (_m, slug: string, label?: string) => {
    if (!refs.includes(slug)) refs.push(slug);
    const text = escapeHtml(label ?? slugToTitle(slug));
    const state = isPublished(slug) ? "live" : "stub";
    return `<a class="clink" href="/c/${slug}" data-slug="${slug}" data-state="${state}">${text}</a>`;
  });
  return { html: out, refs };
}

/** Extract [[links]] without rewriting, for the build's graph pass. */
export function extractRefs(html: string): string[] {
  const refs: string[] = [];
  for (const m of html.matchAll(LINK)) {
    if (!refs.includes(m[1])) refs.push(m[1]);
  }
  return refs;
}

/**
 * Separates a lesson's simulation code from its markup.
 *
 * Inline <script> tags in server-rendered HTML execute during the initial parse
 * — before React hydrates — and the first thing every simulation does is write
 * its readouts into the DOM. React then hydrates against markup that has
 * already changed underneath it and reports a mismatch.
 *
 * So the server ships prose only, and the runtime appends the scripts once the
 * tree is hydrated. The prose is still fully server-rendered, which is what
 * search engines and no-JS readers need; only the simulations wait for mount.
 */
export function extractScripts(html: string): { html: string; scripts: string[] } {
  const scripts: string[] = [];
  const stripped = html.replace(
    /<script\b[^>]*>([\s\S]*?)<\/script>/gi,
    (_match, code: string) => {
      scripts.push(code);
      return "";
    },
  );
  return { html: stripped, scripts };
}

export interface SplitLesson {
  free: string;
  gated: string;
  hasMarker: boolean;
}

/**
 * Split at the paywall marker. Non-subscribers are sent `free` only — the gated
 * HTML never reaches the browser, so the paywall is not a CSS trick.
 */
export function splitAtPaywall(html: string): SplitLesson {
  const i = html.indexOf(PAYWALL_MARKER);
  if (i === -1) return { free: html, gated: "", hasMarker: false };
  return {
    free: html.slice(0, i),
    gated: html.slice(i + PAYWALL_MARKER.length),
    hasMarker: true,
  };
}

// --- lesson checks ----------------------------------------------------------

const BANNED = [
  [/<script[^>]*\ssrc=/i, "external <script src> — lessons must be self-contained"],
  [/\bfetch\s*\(/, "fetch() — lessons must run offline with no network"],
  [/XMLHttpRequest/, "XMLHttpRequest — lessons must run offline with no network"],
  [/\bimport\s*\(/, "dynamic import() — lessons must be self-contained"],
  [/<link[^>]*stylesheet/i, "external stylesheet — inline the CSS instead"],
  [/localStorage|sessionStorage/, "web storage — lesson state must live in the DOM"],
  [/document\.(write|cookie)/, "document.write / document.cookie"],
  [/<iframe/i, "iframe"],
] as const;

/**
 * A lesson must be *manipulable*. Text with a static diagram is the thing this
 * product exists not to be, so the absence of a control is a hard error.
 */
const CONTROL = /<(input|button|select|textarea)\b|role="slider"/i;

export function checkLesson(
  html: string,
  file: string,
  opts: { tier: "free" | "pro" },
): Problem[] {
  const p: Problem[] = [];
  const err = (message: string) => p.push({ file, level: "error", message });
  const warn = (message: string) => p.push({ file, level: "warn", message });

  if (/<(html|head|body)\b/i.test(html)) {
    err("lesson files are HTML fragments — drop <html>/<head>/<body>");
  }
  for (const [re, why] of BANNED) {
    if (re.test(html)) err(`banned in lesson HTML: ${why}`);
  }
  if (!CONTROL.test(html)) {
    err(
      "no interactive control found — a lesson must let the reader change something",
    );
  }
  if (!/<section\b/i.test(html)) {
    err("lesson must be organised into <section> blocks");
  }

  const split = splitAtPaywall(html);
  if (opts.tier === "pro" && !split.hasMarker) {
    err(
      `pro lesson has no ${PAYWALL_MARKER} marker — nothing would be gated`,
    );
  }
  if (split.hasMarker) {
    if (!/<\/section>\s*$/i.test(split.free.trim())) {
      err(
        `${PAYWALL_MARKER} must sit between top-level sections, right after a </section>`,
      );
    }
    if (!CONTROL.test(split.free)) {
      warn(
        "the free preview has no working simulation — readers cannot tell what they would be paying for",
      );
    } else if (opts.tier === "pro") {
      // A control above the marker is driven by a script above the marker or
      // by nothing at all: non-subscribers are served split.free only, so a
      // simulation whose code sits below the marker renders as dead chrome.
      // The reader moves a slider, nothing happens, and the free preview
      // actively argues against buying.
      if (!/<script\b/i.test(split.free)) {
        err(
          "the free preview has controls but no <script> above the marker — " +
            "its simulation is dead for every non-subscriber. Move the sim's " +
            "<script> (and its <style>) above " + PAYWALL_MARKER,
        );
      }
      const freeSimIds = [...split.free.matchAll(/id="(dc-[^"]+)"/g)].map((m) => m[1]);
      const orphaned = freeSimIds.filter(
        (id) =>
          !split.free.includes(`getElementById("${id}")`) &&
          split.gated.includes(`getElementById("${id}")`),
      );
      if (orphaned.length) {
        err(
          `free-preview simulation(s) ${orphaned.join(", ")} are bootstrapped by ` +
            `a script below ${PAYWALL_MARKER}, so they are dead for non-subscribers`,
        );
      }
      // The mirror of the orphaned check above: a script ABOVE the marker that
      // drives a container BELOW it ships paid content to everyone. Quiz answer
      // keys have leaked this way — the markup never renders for a non-
      // subscriber, but the strings are in the response.
      const gatedIds = [...split.gated.matchAll(/id="(dc-[^"]+)"/g)].map((m) => m[1]);
      const leaked = gatedIds.filter((id) =>
        split.free.includes(`getElementById("${id}")`),
      );
      if (leaked.length) {
        err(
          `script above ${PAYWALL_MARKER} drives gated element(s) ${leaked.join(", ")} — ` +
            "their code, including any quiz answers, is served to non-subscribers. " +
            "Split the script so only the free simulation's half sits above the marker",
        );
      }
      if (/<style\b/i.test(split.gated) && !/<style\b/i.test(split.free)) {
        warn(
          "all lesson <style> sits below the marker — check the free preview is not unstyled",
        );
      }
    }
  }

  p.push(...checkStyleScoping(html, file));
  return p;
}

/**
 * Lesson CSS is injected into the page, so it has to stay inside its own
 * namespace. Every selector must be anchored on a .dc- class.
 */
export function checkStyleScoping(html: string, file: string): Problem[] {
  const p: Problem[] = [];
  for (const block of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    const css = block[1]
      .replace(/\/\*[\s\S]*?\*\//g, "")
      // Drop at-rule bodies; their inner selectors are checked by the same pass
      // on the next iteration of the outer scan below.
      .replace(/@(media|supports|container)[^{]*\{/g, "");
    for (const m of css.matchAll(/(^|[};])\s*([^{}@;]+)\{/g)) {
      const selectorList = m[2].trim();
      if (!selectorList || selectorList.startsWith("@")) continue;
      for (const sel of selectorList.split(",")) {
        const s = sel.trim();
        if (!s) continue;
        // Keyframe stops (0%, from, to) are not selectors.
        if (/^(from|to|\d+%)$/.test(s)) continue;
        if (!s.includes(`.${SCOPE_PREFIX}`)) {
          p.push({
            file,
            level: "error",
            message: `unscoped CSS selector "${s}" — every lesson selector must include a .${SCOPE_PREFIX}* class`,
          });
        }
      }
    }
  }
  return p;
}

/**
 * The "true web" linter: if a lesson says "AQE" four times in prose and never
 * links it, the graph is lying about how these concepts connect.
 */
export function lintUnlinkedMentions(
  html: string,
  aliasToSlug: Map<string, string>,
  selfSlug: string,
  file: string,
): Problem[] {
  // A concept that is already linked somewhere in the lesson is in the graph;
  // repeating its name afterwards is normal prose, not a missing edge.
  const linked = new Set(extractRefs(html));

  const prose = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(pre|code)[\s\S]*?<\/\1>/gi, " ")
    .replace(/\[\[[^\]]+\]\]/g, " ")
    .replace(/<[^>]+>/g, " ")
    .toLowerCase();

  const p: Problem[] = [];
  const seen = new Set<string>();
  for (const [alias, slug] of aliasToSlug) {
    if (slug === selfSlug || seen.has(slug) || linked.has(slug)) continue;
    if (alias.length < 3) continue;
    const re = new RegExp(`(^|[^\\w-])${escapeRegExp(alias)}([^\\w-]|$)`, "g");
    const hits = prose.match(re)?.length ?? 0;
    if (hits >= 2) {
      seen.add(slug);
      p.push({
        file,
        level: "warn",
        message: `mentions "${alias}" ${hits}x without ever linking it — use [[${slug}|${alias}]] on first use`,
      });
    }
  }
  return p;
}

// --- helpers ----------------------------------------------------------------

export function slugToTitle(slug: string): string {
  return slug.replace(/-/g, " ");
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
