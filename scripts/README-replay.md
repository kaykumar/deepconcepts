# replay.mjs — catch control-state carry-over

## What it catches

The dominant defect in this corpus: **a number that is real, but not true where
the reader is standing.** The reader accumulates control state as they follow a
lesson in order. A figure verified at "the setting its own paragraph names" can
still be wrong, because an earlier section moved a different control and never
restored it.

Checking each paragraph in isolation does **not** catch this. One writer
carefully verified four lessons that way and was telling the truth about it —
document-order replay then found **33 defective claims**, 16 of 22 steps
mismatched in a single lesson. In another, one unrestored slider pair falsified
every number in four later sections, and the final claim passed *only by
accident* because two sliders happened to still hold the values it needed.

The subtlest variant is a **checkbox**, not a slider: a value left obviously odd
gets noticed, an unticked-then-never-reticked box is invisible.

## Use

```js
import { open } from "../scripts/replay.mjs";

const s = open("corpora/engineering/lessons/<slug>.html", "dc-<simid>");

// One step per instruction the prose gives, in DOCUMENT ORDER.
// Mutate ONLY the controls that paragraph names — everything else persists,
// exactly as it does for a reader scrolling down.
s.step("free preview: defaults",        {},                    { hero: "16" });
s.step("S3: turn on re-verification",   { verify: "changed" }, { hero: "16" });
s.step("S4: add description coverage",  { cover: true },       { hero: "0"  });

console.log(s.done());   // { fails, checks }
```

`step(label, controls, expected)` returns the full readout map. Keys are the
`data-out` names; `@name` gives that element's `aria-label`, so you can assert
screen-reader text too — several defects have been found only there.

## Limitation — read this before assuming it is broken

`domshim.mjs` is a **minimal** DOM: enough to execute a lesson IIFE and drive
its controls, not a browser. Lessons touch different DOM surface, so a sim using
something unimplemented throws immediately (`Cannot read properties of
undefined`).

**That is expected, and the fix is cheap: add the missing method to
`domshim.mjs`.** It is a plain class — `parentNode`, `insertBefore`, `classList`
and the sibling accessors were each added this way. Extending the shim is part
of running the tool, not a sign the tool is wrong.

Verified working on the lessons it was built against. Not yet general across all
99 — treat a throw as "extend the shim", not "skip the check".

## Two silent false passes it used to produce (fixed 2026-08-25)

A crash is a gift — you see it and fix it. These three failures were silent:
the harness reported "0 problems" having tested nothing.

1. **`listeners[0]` was assumed to be the renderer.** It is, if the sim binds a
   delegated handler to its root. If it binds a per-control handler first — and
   that handler resets a sibling (`syncWork(true)` on an algorithm change,
   `rule.value = "manual"` on a slider touch) — then every `set()` wiped a
   control before rendering. `open()` now prefers the listener bound to the sim
   root, warns when there is none, and takes `{renderIndex: n}` to override.
   `s.listeners` is exposed so you can look.
2. **A sim could revert the control you just wrote** and every later assertion
   would pass against a state you never reached. `set()` now re-reads each
   control after `render()` and warns when it does not hold the written value.
   If you see that warning, nothing below it is testing what you think.
3. **`domshim.mjs` dropped elements it did not recognise.** It kept only
   class / `data-in` / `data-out` / `data-slot` / `data-tok`, so controls keyed
   by anything else (`data-key`, `data-event`) did not exist: the sim's selector
   returned nothing, the control was inert, and a sweep ran one degenerate
   configuration N times and called it clean. It now keeps any element carrying
   any `data-*` attribute. Radio groups still collapse to one settable element,
   but each radio now also exists with a live `.checked`, so
   `forEach(r => { if (r.checked) … })` works.

4. **`:checked` was parsed and then ignored**, and **`.value` does not select a
   radio.** Together these made a radio-driven sim report one option for every
   setting — silently, with no warning, sweeping green. `collect()` now honours
   `:checked`, and `set()` routes a radio write through its group so the
   selection actually changes. Drive a radio group by EITHER the group name or
   any member's `data-in`; both work, and `s.state` reports the group's
   selection rather than the member's own option.

5. **A replay that asserts nothing reported `{fails: 0, checks: 0}`** and read
   as a clean run. Two shipped drivers passed `{}` as every expectation and
   verified nothing at all. `done()` now says so out loud. **Zero checks is not
   a pass.**

If a sweep comes back suspiciously clean, drive one control to both extremes and
assert the readout *changed*. A control that cannot move is the failure this
harness is worst at seeing.

## What it does not catch

Layout, real rendering, CSS, and anything requiring actual browser event
dispatch. It asserts the numbers a reader sees, not how the page looks.
