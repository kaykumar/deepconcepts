---
name: write-lesson
description: Write an interactive DeepConcepts lesson — a manipulable simulation of a mechanism plus the prose around it — for a concept already in the corpus. Use when turning a queued concept into a published lesson.
---

> Paths below assume the **engineering** corpus. **For CORPUS=physics, read PHYSICS.md in this directory before writing anything** — the evidence and verification standards differ. The engine is corpus-parameterized: `CORPUS=<id>` selects `corpora/<id>/` (subjects and site identity in its `corpus.json`). For another corpus, substitute its directory — and use that subject's evidence standard, not this one's.

# Write a lesson

Produce `corpora/engineering/lessons/<slug>.html`: an HTML fragment containing prose and at
least one working simulation the reader operates.

The bar is not "explains the concept well." The bar is: **a reader who thinks
they already understand this changes one parameter and discovers they were
wrong.** If your lesson would survive being converted to a blog post with static
images, it has failed.

## The checklist

Everything below expands on these. If a line is unclear, the lesson that
produced it is in `CASE-LAW.md` — read the case, not the whole document.

**Record**
1. The record's `misconception` is the spine. Fix the record before writing.
2. Fill `symptoms` with what people type at 2am — it is weighted 6 in search,
   above `summary`, and it is how readers who don't know the name find you.
3. `prerequisite` edges point ONE WAY. Check the target for a back-edge first.
4. Aliases must be unique corpus-wide. Never a generic English word.

**Instrument**
5. Model a mechanism, not a curve. The insight must be emergent.
6. Make the boundary reachable — the case where the fix fails.
7. Every number in the prose must hold on the reader's CUMULATIVE path.
8. Re-state the full control state in the first paragraph after `<!--PAYWALL-->`.
9. No reachable state may contradict the thesis. Reserve strong words.
10. Sweep for throws, NaN, wedged states, and count agreement (nouns AND verbs).
11. Every `role="img"` needs a live `aria-label`; `role="table"` rows need cells.
12. Quiz feedback must reproduce at the setting it names.

**Sources**
13. Primary only. Verbatim, correct section, and in scope.
14. Verify defaults against source, never a blog. Version-pin what will rot.
15. If the docs and the source disagree, say so — that is the lesson.

**Shipping**
16. Free sim's `<style>` and `<script>` go ABOVE the marker, inside the last
    free `<section>`; a script above the marker must not drive a gated element.
17. Replay in document order with `scripts/replay.mjs` before hand-off.
18. Flip `status: "review"` LAST.

## Start from the record, not the topic

Read `corpora/engineering/concepts/<slug>.json`. The `misconception` field is the spine of
the lesson — everything in the file exists to break that specific belief. If the
record's misconception is vague, fix the record first.

Read two or three of the `evidence` URLs. They tell you what people actually get
wrong and in what words, which is what the prose should answer.

Then verify the mechanism against a primary source — the project's own
documentation, source code, design doc or KIP/JEP. Blog posts are for finding
the confusion, never for establishing the facts. **Accuracy outranks
everything.** A beautiful simulation of behaviour the system does not have is
the worst thing this site can publish.

## File shape

An HTML fragment. No `<html>`, `<head>` or `<body>`. Organised into `<section>`
blocks — each section is laid out on a reading-width column, and any `.dc-sim`
inside a section breaks out to full width automatically.

```html
<section>
  <p class="dc-lede">The claim, stated flatly.</p>
  <p>Why the obvious reading of it is wrong.</p>
  <div class="dc-sim" id="dc-<something>"> … </div>
</section>
<!--PAYWALL-->
<section>
  <h2>…</h2>
</section>
```

`<!--PAYWALL-->` splits free from gated. It must sit at the top level,
immediately after a `</section>`. Everything above it is served to everyone;
everything below is withheld from non-subscribers server-side. Required for
`tier: "pro"`.

Put a **complete, working simulation above the marker.** The free preview has to
demonstrate the product, not tease it.

## Linking — this is a web, not a list

Write `[[slug|link text]]` inline in prose. It renders as a concept link with a
hover card showing that concept's summary and misconception.

- Link on **first mention** of any concept that has, or should have, its own
  page. A lesson that names AQE four times without linking it is lying about how
  the graph connects.
- Link to concepts that **do not exist yet**. The build creates a stub page and
  queues them, and inbound links are what ranks the queue. This is how the
  corpus decides what to write next — do not avoid a link because the target is
  unwritten.
- Every lesson should link at least two other concepts, and declare the
  important ones as typed `edges` in the JSON record too (`prerequisite`,
  `next`, `contrasts-with`, `part-of`). Untyped `[[links]]` become `mentions`
  edges automatically.
- **`prerequisite` edges must point one way only.** If A says B is a
  prerequisite and B says A is, there is no valid order to read them in and the
  build fails with a cycle error. Two concepts that genuinely depend on each
  other are one of: a prerequisite plus a `next` in the reverse direction, or a
  pair of `contrasts-with` edges. Before declaring a prerequisite, check the
  target's record for an edge pointing back at you.

## The instrument kit

The generic simulation chrome lives in `app/globals.css`. Use these classes —
do not restyle them. The primitives render as bench-instrument controls
globally (range = fader with filled track and LED value chip, checkbox = DIP
switch, radio = selector key with indicator lamp, select = flat selector):
plain `<input>`/`<select>` markup gets all of it for free, so never add
per-lesson control CSS. The track fill uses a `--p` property set by app
chrome — a sim must never read or depend on it. Consistency across lessons is what lets a reader understand
a new simulation before reading its caption.

| Class | What it is |
| --- | --- |
| `.dc-sim` | Simulation container. Give it a unique `id`. |
| `.dc-controls`, `.dc-controls--tight` | Grid of controls |
| `.dc-ctl` + `.dc-ctl-label` (with a `<b>` for the live value) | One labelled control |
| `.dc-toggles`, `.dc-toggle` | Checkbox / radio rows |
| `.dc-help` | Small note under the controls |
| `.dc-readouts`, `.dc-readout`, `.dc-readout--hero` | Numeric readouts; `--hero` is the one number that matters |
| `.dc-panel` + `<figcaption>` | A titled chart area |
| `.dc-bars` / `.dc-bar` | Bar chart on a measurement grid |
| `.dc-gantt` / `.dc-lane` / `.dc-slice` | Timeline of parallel workers |
| `.dc-grid` / `.dc-cell` | Matrix / heat grid |
| `.dc-caption` | Explanatory line under a figure |
| `.dc-swatch` + `--hot`/`--warm`/`--calm`/`--split`/`--merged` | Legend swatch |
| `.dc-stage` + `.dc-marks` | A figure the reader can drag on; `.dc-marks` is the overlay |
| `.dc-playhead`, `.dc-tick` | Where the cursor points, and the moments worth stepping to |
| `.dc-transport` + `.dc-transport-now` | Step between events; the readout says which one |
| `.dc-quiz`, `.dc-quiz-q`, `.dc-quiz-opts`, `.dc-quiz-feedback` | Self-check |
| `.dc-lede` | Opening paragraph |

**The colour language is semantic and must not be repurposed:**

- `var(--hot)` — the thing that hurts: the straggler, the hot partition, the
  blocked rule, the critical path. Set `data-kind="max"` on a bar or slice.
- `var(--warm)` — pressure short of failure: spill, lag, backpressure, retry.
  `data-kind="spill"`.
- `var(--calm)` — healthy, balanced, the good state. The default.
- `var(--muted)`, `var(--rule)`, `var(--ink)`, `var(--surface)` — chrome.

A reader who learned in the shuffle lesson that magenta means "this is your
bottleneck" must find the same thing true in yours.

## Simulation rules

**Model a mechanism, not a curve.** Do not plot a formula the reader could have
been told. Simulate the actual moving parts — hash a key to a partition,
schedule tasks onto slots, advance a log offset, expire a lease — and let the
number fall out of it. The insight has to be *emergent*, or the reader learns a
graph shape instead of a mechanism.

**Expose the parameter that changes the answer.** Usually one control carries
the lesson and the rest are context. Give the important one the widest range and
make sure both extremes are instructive.

**Show why, not just what.** The strongest pattern in this corpus is a decision
log: as the reader moves a threshold, the simulation prints the decision it made
and the reason it made it ("partition 9 qualifies on size but holds one key, so
it cannot be split"). Docs tell you the parameters; only this tells you the
reasoning.

**Include the case where the fix fails.** Every mechanism has a boundary. Make
the reader able to reach it.

**A stage never owns state.** If a figure answers a click or a drag, it must
write to a `[data-in]` control that already exists and then re-render — never
hold the value itself. One value then stays reachable four ways: by pointer,
by the labelled control, by keyboard, and by `scripts/replay.mjs`, which
cannot dispatch a pointer event and would otherwise be unable to verify the
lesson at all. Direct manipulation is a second hand on the same dial, never
the only hand. Pointer paths still need a real browser or jsdom to test: the
shim will report a clean replay while never having moved the figure.

**Never put a count of the simulation's own events in the prose.** "step
between the eight moments" is true at the defaults and false as soon as the
reader touches a control — the same carry-over defect as any other quoted
figure. Name the readout that says it instead. (CASE-LAW:
kafka-consumer-rebalancing, where the count moves 17 to 18 on four different
single-control changes.)

**A quiz's feedback must be reproducible in the simulation it points at.**
"try it with X on" is a factual claim about the instrument, checked by nobody
unless you check it. Name the exact row or readout to watch, verify at the
setting you name, and confirm the marked-correct option is correct under the
quiz's own premise. (CASE-LAW: sec-mutual-tls, dynamic-file-pruning.)

**Quotations must be verbatim, correctly located, and in scope.** Cite the
section you actually read; quote what it actually says; confirm the requirement
governs the thing your sentence is about. A plausible citation to the wrong
place is worse than none. (CASE-LAW: RFC 8446, RFC 5681, MCP consent.)

**A universal claim must be swept, never spot-checked.** "always", "never",
"not once", "no setting" are claims about every state; checking the default
proves nothing. If it holds only mostly, say where it breaks and quantify it —
a working rule with a reachable boundary beats a law that is not one.
(CASE-LAW: rag-cosine-similarity-relevance.)

**When the instrument disagrees with received wisdom, publish the
disagreement** — provided you verified the mechanism against primary sources.
It is the most valuable thing this corpus can produce. (CASE-LAW:
kafka-static-membership.)

**Never let the instrument collapse a distinction the lesson is built on.**
If you distinguish two kinds of absence, failure, or zero, the readouts, log
and markup must distinguish them too — own glyph, own log sentence.
(CASE-LAW: sandbox-isolation-layers.)

**A quotation can be verbatim, correctly located, and still wrong — check its
SCOPE.** A review found a genuine MUST from the MCP spec applied to the wrong
dialog: it governs the one-click consent shown before connecting a new local
server, not the per-tool-call approval prompt the paragraph was about (which has
no such requirement anywhere). Confirm the requirement governs the thing your
sentence is about, not merely that the words exist in that document.

**If the instrument cannot show the thesis, suspect the READOUT** — not the
model, and not the claim. Ask which quantity the claim is actually about
before concluding the mechanism is wrong. (CASE-LAW: llm-quantization.)

**The instrument must never contradict the thesis, at any reachable state.**
The readouts ARE the argument, so a control setting that makes them assert the
opposite refutes the lesson in the reader's hands. Reserve your strongest word
for the state that earns it, give every reachable state a decision-log branch,
and assert in your sweep that the strong claim is *unreachable* without the
mechanism that justifies it. (CASE-LAW: injection-defense-limits, bufferbloat,
index-bloat.)

**Say when the model is a model.** If absolute numbers are illustrative rather
than a real cost model, say so in a caption. Never imply a timing is a benchmark.

### Technical constraints, enforced by the build

- Inline `<style>` and `<script>` only. No external scripts, stylesheets, fonts
  or images.
- No `fetch`, `XMLHttpRequest`, dynamic `import()`, `localStorage`,
  `sessionStorage`, `document.cookie`, `document.write`, or `<iframe>`. A lesson
  runs offline, forever, with no dependencies.
- **Every CSS selector you write must contain a `.dc-` class.** Lesson CSS is
  injected into the page; an unscoped selector would leak into the site. Only
  add CSS for things the kit does not already provide.
- At least one real control (`<input>`, `<button>`, `<select>`).
- Wrap each simulation in an IIFE that guards on a ready flag, because the
  script may be evaluated again after a client-side navigation:

```html
<script>
(function () {
  var root = document.getElementById("dc-thing");
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "1";
  // … query controls inside root only, never document-wide
})();
</script>
```

- Keep it accessible: label every control, put `aria-live="polite"` on readout
  regions, give charts an `aria-label` that states the current situation in
  words, and never encode meaning in colour alone — the readouts carry it too.
- **Make generated text agree with its count, in BOTH directions.** "1 blocks"
  is the obvious half; the half no regex finds is the VERB ("reader-1 ... now
  carry"). Check nouns and verbs at every count a readout can reach.

- **Use a `plural(n, one, many)` helper everywhere a number meets a noun**, and
  sweep your aria text across the control space before hand-off.

- **Every `role="img"` needs a live `aria-label`**, and `role="table"` rows
  need `role="cell"` on their cells. Name what the element currently SHOWS.


## Prose

Write for someone who has already read the docs and is unconvinced. Plain
declarative sentences. No "let's dive in", no "in today's fast-paced world", no
restating the heading as the first line of the section.

### Hard to understand is a bug

A lesson that is correct and impenetrable has failed. Difficulty belongs in the
*mechanism*, never in the writing. Specifically:

- **Define every term at first use, in the sentence that uses it.** Not in a
  glossary, not later. "The xmin horizon — the oldest transaction id any open
  session can still see — is what pins vacuum."
- **Never leave an acronym unexpanded on first appearance**, including ones you
  consider obvious. AQE, MVCC, RRF, KDF, BDP, GQA: expand each once.
- **One idea per sentence.** If a sentence has two clauses joined by "which"
  and a parenthetical, it is three sentences.
- **State the conclusion before the derivation.** Say what happens, then why.
  A reader who stops halfway should still have learned the thing.
- **Anchor abstractions in something countable.** Not "the cache grows with
  sequence length" but "at 8k tokens this one request is holding 2 GB, and you
  have room for eleven of them."
- **Write instructions that survive being read out of order.** Every instruction
  names the controls it depends on, plus a "reset the panel" paragraph at
  section boundaries. Two lessons in a batch of eight passed replay first time
  and both did exactly this. It makes carry-over structurally impossible.

- **Re-state the full control state in the first paragraph after the marker.**
  Whatever the free preview's last instruction left switched on is still on.
  Four of seven lessons in one batch shipped with this. See CASE-LAW.

- **Every number must hold on the reader's cumulative path**, not just at the
  setting its own paragraph names. Verify with `scripts/replay.mjs`. This is
  the most common defect in the corpus; see CASE-LAW for how it hides.

- **Say the number, not the adjective.** "Significant overhead" tells the reader
  nothing; "38 minutes instead of 12 seconds" tells them everything.
- **Read your opening paragraph as someone who has never heard of the topic.**
  If it only makes sense to someone who already knows the answer, rewrite it.

Jargon is allowed and often necessary — this is a technical site and precision
matters. What is not allowed is jargon that arrives undefined and unexplained.
The test is whether a competent engineer from a *neighbouring* speciality can
follow it: a backend engineer reading the Spark lesson, a data engineer reading
the TLS lesson.

Structure that works:

1. State the claim flatly, then the instrument, then tell them what to move.
2. Why the obvious fix stops working (the misconception, hit directly).
3. The mechanism underneath, in enough detail to reason from.
4. The boundary — where the mitigation fails and why.
5. How to check it in a real system: the exact UI panel, metric, log line or
   `EXPLAIN` output, and the number that confirms the diagnosis.

Section 5 is what makes the lesson worth paying for. Be specific enough that a
reader can act on it tomorrow.

## Finish

Do these in order. The status flip is LAST — a critic starts reviewing the
moment it changes, and re-derives every number from the file it reads, so a
lesson edited after hand-off means the critic certified a version that no
longer exists.

1. Give the record a real `readMinutes`, any new `edges`, and a `symptoms`
   array. Leave `status` alone for now.
2. Run `npm run content:build` and fix every error. Warnings usually mean a
   missing link — take them seriously.
3. Run the site (`npm run dev`) and open `/c/<slug>`. Move every control through
   its full range. Confirm the readouts change, nothing throws in the console,
   and the free preview alone is worth reading.
4. **Replay the lesson in document order with `scripts/replay.mjs`** — required.
   One `step()` per instruction your prose gives, mutating only the controls
   that paragraph names, asserting every quoted figure. Start from the free
   preview's FINAL state, not from defaults. See `scripts/README-replay.md`.
   This is the only check that catches control-state carry-over, the most common
   defect in this corpus by a wide margin. If the shim throws on your
   simulation, do NOT edit `scripts/domshim.mjs` — it is shared by every agent
   and concurrent edits collide. Report the missing method instead.
5. Sweep the control space for throws, NaN/negative readouts, wedged states, and
   count-agreement in every log line and `aria-label`.
6. **Now** set `status: "review"` — as your last action. If you must change the
   lesson afterwards, set the record back to `queued` first, edit, then flip to
   `review` again; the status going backwards is the signal that it moved.
   Never set `status: "published"` yourself — that is the gate's decision.
