// Replays a lesson in DOCUMENT ORDER against one running control state.
// set() mutates only the controls a paragraph names; everything else persists,
// exactly as it does for a reader scrolling down the page.
import { buildRoot, makeDocument, loadLesson } from "./domshim.mjs";

/**
 * Lessons commonly debounce their render through setTimeout. Under a
 * synchronous replay that means render() only QUEUES work — every readout
 * stays at its default, every assertion compares default-to-default, and the
 * whole replay reports 0 mismatches while testing nothing. That is a silent
 * false pass, which is worse than a crash. Run timers inline for the duration
 * of the replay so a queued render happens before we read the readouts.
 */
function runTimersInline() {
  const realTimeout = globalThis.setTimeout;
  const realInterval = globalThis.setInterval;
  // Lessons reach for these through `window.` as often as bare. Aliasing
  // window to globalThis makes window.requestAnimationFrame / window.setTimeout
  // resolve to the inline shims below instead of throwing ReferenceError.
  if (!globalThis.window) globalThis.window = globalThis;
  globalThis.setTimeout = (fn) => { try { fn(); } catch {} return null; };
  globalThis.setInterval = () => null;              // never loop a replay
  globalThis.clearTimeout = () => {};
  globalThis.clearInterval = () => {};
  globalThis.requestAnimationFrame = (fn) => { try { fn(); } catch {} return null; };
  return () => {
    globalThis.setTimeout = realTimeout;
    globalThis.setInterval = realInterval;
  };
}

export function open(path, simId, opts = {}) {
  const restoreTimers = runTimersInline();
  const { html, scripts } = loadLesson(path);
  // Cut at the next top-level .dc-sim / .dc-quiz container, so a lesson with
  // several simulations does not hand this one the next one's controls and
  // readouts. Inner ids (id="dc-thing-help") stay inside the slice.
  const start = html.indexOf(`id="${simId}"`);
  if (start < 0) throw new Error("no element with id " + simId);
  const rest = html.slice(start + 1);
  const nextBoundary = rest.search(/class="dc-(sim|quiz)"/);
  const simHtml = nextBoundary < 0 ? html.slice(start) : html.slice(start, start + 1 + nextBoundary);
  const root = buildRoot(simHtml, simId);
  const doc = makeDocument(root);
  const src = scripts.find((s) => s.includes(`getElementById("${simId}")`));
  if (!src) throw new Error("no script for " + simId);
  const listeners = [];
  const proto = Object.getPrototypeOf(root);
  const orig = proto.addEventListener;
  proto.addEventListener = function (ev, f) { listeners.push({ el: this, ev, fn: f }); };
  new Function("document", src)(doc);
  proto.addEventListener = orig;
  // The render function is the DELEGATED handler bound to the sim root.
  // Taking listeners[0] by position was wrong whenever a sim registered a
  // per-control handler first: one such handler resets a sibling control on
  // every event, so every set() silently wiped it and the lesson's central
  // slider was "verified" at its default in every swept state. Three auditors
  // hit this independently on three different lessons. Prefer the root
  // listener; if there is none, keep the old behaviour but say so out loud.
  const onRoot = listeners.filter((l) => l.el === root);
  let render;
  if (opts.renderIndex !== undefined) {
    render = listeners[opts.renderIndex].fn;
  } else if (onRoot.length) {
    render = onRoot[0].fn;
  } else {
    // No delegated handler. The house pattern binds ONE render function to
    // every control in a loop, so the most-repeated function REFERENCE is the
    // renderer. Position is not: several lessons bind a preset button's click
    // handler first, and driving through that applied a preset on every set().
    const counts = new Map();
    for (const l of listeners) counts.set(l.fn, (counts.get(l.fn) || 0) + 1);
    let best = null, bestN = 0;
    for (const [fn, n] of counts) if (n > bestN) { best = fn; bestN = n; }
    if (bestN > 1) {
      render = best;
    } else {
      render = listeners[0].fn;
      if (listeners.length > 1) {
        console.log(`  WARNING   #${simId} binds ${listeners.length} handlers, none to the root ` +
          `and none repeated, so the renderer cannot be identified by shape. Falling back to the ` +
          `first. Inspect s.listeners and pass {renderIndex: n} if a set() warns about a revert.`);
      }
    }
  }
  const inputs = Object.fromEntries(root.children.filter(c => c.dataset.in !== undefined).map(c => [c.dataset.in, c]));
  const outs = Object.fromEntries(root.children.filter(c => c.dataset.out !== undefined).map(c => [c.dataset.out, c]));

  // A radio member's own .value is its option, not the group's selection.
  // Both the state snapshot and the revert check must read the group.
  const groupOf = (el) => (el.attrs && el.attrs.type === "radio")
    ? root.children.find((c) => c.tagName === "SELECT" && c.attrs && c.attrs.name === el.attrs.name)
    : null;
  const readControl = (el) => {
    const g = groupOf(el);
    if (g) return g.value;
    return (el.tagName === "SELECT" || el.value !== "") ? el.value : el.checked;
  };

  const state = {};
  for (const [k, el] of Object.entries(inputs)) {
    state[k] = readControl(el);
  }

  let fails = 0, checks = 0;
  function set(mut) {
    for (const [k, v] of Object.entries(mut)) {
      if (!(k in inputs)) throw new Error("no control " + k);
      state[k] = v;
      const el = inputs[k];
      // Writing .value on a member of a radio group changes its value
      // attribute, not the selection — and it reads back what you wrote, so no
      // revert warning fires and the sim keeps its old selection forever.
      // Route through the group element (the collapsed select carrying the
      // shared name), whose value drives every member's live .checked.
      const group = groupOf(el);
      if (group && typeof v !== "boolean") group.value = String(v);
      else if (typeof v === "boolean") el.checked = v;
      else el.value = String(v);
    }
    render();
    // A handler can rewrite the very control we just wrote — "touching the
    // slider means you own it" reverting a mode select, an algorithm change
    // resetting a work factor. Every assertion after that tests a state the
    // driver never actually reached, and it passes. Catch it here.
    for (const [k, v] of Object.entries(mut)) {
      const el = inputs[k];
      // A boolean write means "select/tick this element", so read back .checked
      // — for a radio member that is the live getter over its group. Comparing
      // the group's selected VALUE against `true` can never match, and warned
      // on every radio write.
      const now = typeof v === "boolean" ? el.checked : readControl(el);
      if (String(now) !== String(v)) {
        console.log(`  WARNING   control "${k}" set to "${v}" reads "${now}" after render — ` +
          `the sim reverted it; assertions below are not testing what you think`);
      }
    }
    const r = Object.fromEntries(Object.entries(outs).map(([k, e]) => [k, e.textContent]));
    for (const [k, e] of Object.entries(outs)) {
      const al = e.attrs && e.attrs["aria-label"];
      if (al) r["@" + k] = al;
    }
    return r;
  }
  function step(label, mut, expect) {
    const r = set(mut || {});
    const bad = [];
    for (const [k, want] of Object.entries(expect || {})) {
      checks++;
      const got = r[k];
      if (String(got) !== String(want)) bad.push(`${k}: prose says "${want}", page shows "${got}"`);
    }
    if (bad.length) {
      fails++;
      console.log(`  MISMATCH  ${label}`);
      bad.forEach((b) => console.log(`            ${b}`));
      console.log(`            state: ${JSON.stringify(state)}`);
    } else {
      console.log(`  ok        ${label}`);
    }
    return r;
  }
  // root/outs are exposed so a replay can substring-assert a decision log or
  // read an aria-label that lives on an element the readout map does not cover.
  return {
    set, step, state, root, outs, listeners,
    done: () => {
      restoreTimers();
      // A driver whose step() calls all pass `{}` as their expectation reports
      // {fails: 0, checks: 0} and reads as a clean run. It verified nothing.
      if (checks === 0) {
        console.log(`  WARNING   #${simId} replay made 0 assertions — this is not a pass. ` +
          `step(label, controls, expected) needs an expected map to check anything.`);
      }
      return { fails, checks };
    },
  };
}
