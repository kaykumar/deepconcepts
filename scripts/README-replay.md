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

## What it does not catch

Layout, real rendering, CSS, and anything requiring actual browser event
dispatch. It asserts the numbers a reader sees, not how the page looks.
