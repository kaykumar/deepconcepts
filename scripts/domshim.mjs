// Minimal DOM good enough to execute a lesson IIFE and catch runtime errors.
import { readFileSync } from "node:fs";

class El {
  constructor(tag) {
    this.tagName = (tag || "div").toUpperCase();
    this.children = []; this.attrs = {}; this.dataset = {};
    this.style = {}; this._text = ""; this.className = "";
    this.value = ""; this.checked = false; this.options = []; this.parentNode = null;
  }
  // Aggregates over descendants, as a real DOM does. The getter used to return
  // only this element's own text, so a decision log built the normal way —
  // logEl.textContent = ""; then appendChild(row) per line — read back as the
  // empty string at EVERY control setting. A sweep asserting "the log is never
  // empty", or scanning log lines for "1 requests", was reading a constant "",
  // finding nothing, and reporting clean. Decision logs are this corpus's
  // strongest teaching pattern and they were invisible to the harness.
  //
  // Children are joined with a space and the result is whitespace-normalised,
  // which the DOM does not do (it concatenates bare). That is deliberate: rows
  // a reader sees as separate lines must not glue into "STOPPEDsurface" and
  // break an assertion, or manufacture a plural match that is not on screen.
  // It also makes this path agree with the innerHTML setter below, so a lesson
  // gets the same text whichever way it builds its log.
  get textContent() {
    if (!this.children.length) return this._text;
    const kids = this.children.map((c) => c.textContent).filter(Boolean).join(" ");
    return `${this._text} ${kids}`.replace(/\s+/g, " ").trim();
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  // Lessons build charts and decision logs by assigning innerHTML. Keeping the
  // raw markup AND a tag-stripped textContent lets a replay assert log lines.
  get innerHTML() { return this._html || ""; }
  set innerHTML(v) {
    this._html = String(v);
    this._text = String(v)
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&times;/g, "\u00d7")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/\s+/g, " ").trim();
    this.children = [];
  }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; }
  get parentElement() { return this.parentNode ?? null; }
  get firstChild() { return this.children[0] ?? null; }
  get lastChild() { return this.children[this.children.length - 1] ?? null; }
  insertBefore(c, ref) {
    const i = ref ? this.children.indexOf(ref) : this.children.length;
    c.parentNode = this;
    this.children.splice(i < 0 ? this.children.length : i, 0, c);
    return c;
  }
  closest() { return null; }
  focus() {}
  get classList() {
    const self = this;
    return {
      add() {}, remove() {}, toggle() {},
      contains(c) { return String(self.className).split(/\s+/).includes(c); },
    };
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  hasAttribute(k) { return this.attrs[k] !== undefined; }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener() {}
  querySelectorAll(sel) { return collect(this, sel); }
  querySelector(sel) { return collect(this, sel)[0] || null; }
}

function walk(node, out) {
  out.push(node);
  node.children.forEach((c) => walk(c, out));
  return out;
}
function collect(root, sel) {
  const all = walk(root, []).slice(1);
  const m = sel.match(/^\[([a-z-]+)\](:checked)?$/);
  // tag[attr="value"] and an optional :checked, which is how a lesson reads
  // the selected member of a radio group.
  const eq = sel.match(/^([a-z]+)?\[([a-z-]+)="([^"]*)"\](:checked)?$/i);
  // ".cls" and "tag.cls", which is how a lesson picks up a row of controls it
  // did not give data-in names to.
  const cls = sel.match(/^([a-z]+)?\.([A-Za-z0-9_-]+)$/);
  // A bare tag selector — querySelectorAll("button"), ("tr"), ("option").
  // Without this it fell through to "return every element in the sim", so a
  // lesson binding one handler per button bound one per NODE, and the handler
  // closed over a <span> that has none of the button's data-* attributes.
  // The sim then read undefined and rendered "undefined" — while a browser
  // would have been perfectly fine. A harness that manufactures a defect the
  // page does not have costs exactly as much trust as one that hides a real
  // one.
  const tagOnly = sel.match(/^([a-z]+)$/i);
  let list;
  if (tagOnly) {
    list = all.filter((e) => e.tagName === tagOnly[1].toUpperCase());
  } else if (cls) {
    list = all.filter((e) =>
      String(e.className).split(/\s+/).includes(cls[2]) &&
      (!cls[1] || e.tagName === cls[1].toUpperCase()));
  } else if (m) {
    list = all.filter((e) =>
      (e.attrs[m[1]] !== undefined || (m[1].startsWith("data-") && e.dataset[camel(m[1].slice(5))] !== undefined)) &&
      (!m[2] || e.checked === true));
  } else if (eq) {
    // :checked was parsed and then ignored. That was harmless while individual
    // radios did not exist, because the selector matched nothing and the lesson
    // threw. Once they do exist it silently returns the FIRST radio forever —
    // the sim reports one option for every setting and a sweep comes back green.
    // Honour it.
    list = all.filter((e) => e.attrs[eq[2]] === eq[3] && (!eq[4] || e.checked === true));
  } else {
    list = all;
  }
  list.forEach = Array.prototype.forEach.bind(list);
  return list;
}
function camel(s) { return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase()); }

/** className plus any data-* attributes, so class and data selectors resolve. */
function applyCommon(e, raw, attr) {
  const cls = attr("class");
  if (cls !== undefined) { e.className = cls; e.attrs.class = cls; }
  const id = attr("id");
  if (id !== undefined) e.attrs.id = id;
  for (const dm of raw.matchAll(/data-([a-z-]+)="([^"]*)"/g)) {
    e.attrs["data-" + dm[1]] = dm[2];
    e.dataset[camel(dm[1])] = dm[2];
  }
}

/** Build a tree containing every [data-in]/[data-out] element in the fragment. */
export function buildRoot(html, simId) {
  const root = new El("div");
  root.attrs.id = simId;
  const tagRe = /<(input|select|option|div|span|b|fieldset|label|figcaption|figure|pre|p|td|th|li|button|code|em|strong|small|output|text|tspan|g|rect|circle|svg)\b([^>]*)>/gi;
  let m;
  let currentSelect = null;
  const radioGroups = {};
  while ((m = tagRe.exec(html))) {
    const tag = m[1].toLowerCase();
    const raw = m[2];
    const attr = (n) => { const r = new RegExp(n + '="([^"]*)"').exec(raw); return r ? r[1] : undefined; };
    const din = attr("data-in"), dout = attr("data-out");
    if (tag === "select") {
      const e = new El("select");
      e.attrs["data-in"] = din; e.dataset.in = din;
      applyCommon(e, raw, attr);
      root.appendChild(e); currentSelect = e;
      continue;
    }
    if (tag === "option") {
      if (currentSelect) {
        // <option>text</option> with no value attribute: the value IS the text,
        // which is what the browser does and what a lesson reading .value gets.
        let v = attr("value");
        if (v === undefined) {
          const after = html.slice(m.index + m[0].length);
          v = after.slice(0, Math.max(0, after.indexOf("<"))).trim();
        }
        currentSelect.options.push(v);
        if (/\bselected\b/.test(raw)) currentSelect.value = v;
        if (!currentSelect.value) currentSelect.value = v;
      }
      continue;
    }
    if (tag === "input" && attr("type") === "radio" && attr("name") !== undefined) {
      // A radio group collapses to one select-like element keyed by its name,
      // so a driver can set the group and the lesson's
      // querySelector('input[name="g"]:checked').value still reads back.
      const g = attr("name");
      let e = radioGroups[g];
      if (!e) {
        e = new El("select");
        e.attrs.name = g; e.attrs["data-in"] = g; e.dataset.in = g;
        radioGroups[g] = e; root.appendChild(e);
      }
      const v = attr("value");
      e.options.push(v);
      if (/\bchecked\b/.test(raw) || !e.value) e.value = v;
      // Also keep the individual radio. A sim that loops
      // `forEach(r => { if (r.checked) pos = r.value })` reads .checked on each
      // input, not `:checked` on the group; without these the loop is a silent
      // no-op and every readout freezes at the fallback branch — a false pass,
      // not a throw. .checked is a live view of the group's value.
      const one = new El("input");
      one.attrs.type = "radio"; one.attrs.name = g; one.attrs.value = v;
      one.value = v;
      applyCommon(one, raw, attr);
      // A radio may carry its own data-in (distinct from the group name);
      // preserve it so the lesson can address the individual button.
      if (din !== undefined && din !== g) { one.attrs["data-in"] = din; one.dataset.in = din; }
      Object.defineProperty(one, "checked", {
        get() { return e.value === v; },
        set(on) { if (on) e.value = v; },
        enumerable: true, configurable: true,
      });
      root.appendChild(one);
      continue;
    }
    const cls = attr("class");
    const dslot = attr("data-slot"), dtok = attr("data-tok");
    // Any data-* attribute is enough to keep an element. Naming the few we knew
    // about dropped controls keyed by anything else (data-key, data-event), and
    // that failure is SILENT: the sim's selector returns nothing, the control is
    // inert, and a sweep runs one degenerate configuration N times and reports
    // clean. A throw is a gift; this was the dangerous mode.
    const anyData = /\sdata-[a-z0-9-]+\s*=/i.test(raw);
    if (din === undefined && dout === undefined && cls === undefined &&
        dslot === undefined && dtok === undefined && !anyData) continue;
    const e = new El(tag);
    if (din !== undefined) { e.attrs["data-in"] = din; e.dataset.in = din; }
    if (dout !== undefined) { e.attrs["data-out"] = dout; e.dataset.out = dout; }
    applyCommon(e, raw, attr);
    if (tag === "input") {
      const type = attr("type");
      // Record the type. Every El carries a boolean `checked` field, so a
      // sweeper that detects checkboxes with `typeof el.checked === "boolean"`
      // classifies RANGE inputs as booleans too: it writes true/false to a
      // slider, the slider never moves off its default, and the sweep reports
      // a clean grid having explored one column of it. Sixth silent false pass
      // of this shape. With the type recorded, a driver can ask what the
      // control IS instead of guessing from a field that is always present.
      if (type !== undefined) e.attrs.type = type;
      if (type === "checkbox") e.checked = /\bchecked\b/.test(raw);
      else e.value = attr("value") ?? "";
      e.min = attr("min"); e.max = attr("max"); e.step = attr("step");
    }
    root.appendChild(e);
  }
  return root;
}

export function makeDocument(root) {
  return {
    getElementById: (id) => (id === root.attrs.id ? root : null),
    createElement: (t) => new El(t),
  };
}

export function loadLesson(path) {
  const html = readFileSync(path, "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const ids = [...html.matchAll(/id="(dc-[^"]+)"/g)].map((m) => m[1]);
  return { html, scripts, ids };
}
export { El };
