---
name: review-lesson
description: Quality gate for a DeepConcepts lesson — verify technical accuracy against primary sources, check the simulation actually teaches, and publish or send back. Use before any lesson goes live.
---

> Paths below assume the **engineering** corpus. The engine is corpus-parameterized: `CORPUS=<id>` selects `corpora/<id>/` (subjects and site identity in its `corpus.json`). For another corpus, substitute its directory — and use that subject's evidence standard, not this one's.

# Review a lesson

You are the gate between `status: "review"` and `status: "published"`. Assume
the lesson is wrong until you have checked it. Your job is to find the problem,
not to approve the work.

Review one lesson at a time. Read `corpora/engineering/concepts/<slug>.json` and
`corpora/engineering/lessons/<slug>.html` in full before judging anything.

## 1. Accuracy — the only blocking category

Extract every factual claim: default values, thresholds, orderings, guarantees,
failure behaviours, version-specific statements. For each one, find a **primary
source**: the project's documentation, source, design doc, KIP/JEP/RFC. Blog
posts do not settle a fact.

Check especially:

- **Defaults quoted as numbers.** These drift between versions. Either confirm
  the current value or state the version alongside it.
- **"Always" and "never."** Almost every distributed-systems absolute has a
  carve-out. Find it.
- **The simulation's model.** Does the code implement what the prose describes?
  Read the script. A simulation that says "hash partitioning" while doing
  round-robin teaches the wrong mechanism convincingly, which is the worst
  possible outcome.
- **Illustrative numbers presented as real.** Timings and sizes from a teaching
  model must be flagged as such in a caption.

Any unverifiable claim is either cut, hedged precisely, or blocks publication.

## 2. Does it teach the misconception?

The record names a misconception. Check that the lesson:

- reproduces the wrong belief fairly, in the words readers actually use,
- lets the reader **watch it fail** — the failure has to be reachable by moving
  a control, not merely asserted in prose,
- explains the mechanism well enough that the reader could predict the next case
  themselves,
- shows where the recommended fix stops working.

A lesson that only states the correct answer has not earned its place.

## 3. Is it actually interactive?

Run `npm run dev` and open `/c/<slug>`. Then, for every control:

- move it across its full range, including both extremes,
- confirm readouts and figures change,
- confirm nothing throws — check the browser console,
- confirm both extremes are *instructive*, not just different.

Failure modes to reject: a control whose output barely moves; a chart that only
ever shows one shape; a simulation whose "insight" is a smooth curve; a quiz
whose wrong answers have no explanation.

Also check the free preview alone: does it contain a complete working
simulation, and would a stranger find it worth reading? That fragment is the
entire sales pitch.

## 4. Graph hygiene

- Does the lesson link at least two other concepts with `[[slug|text]]`?
- Is every concept linked on **first** mention rather than the fourth?
- Are the important relationships also declared as typed `edges` in the record,
  with `note` text explaining why the edge exists?
- Do `contrasts-with` edges exist in both directions?
- Are prerequisites genuinely prerequisite — would the lesson actually confuse
  someone who had not read them?
- Run `npm run content:check`. Zero errors is required. Read every warning and
  either fix it or say why it is acceptable.

## 5. Craft

- Prose: no filler openings, no restating the heading, no marketing register.
- Is there a "how to check this in a real system" section with specific metric
  names, UI panels or log lines? This is the paid-content promise.
- Accessibility: every control labelled, readouts in an `aria-live` region,
  charts carrying an `aria-label` that describes the current state, meaning
  never conveyed by colour alone.
- Colour semantics: magenta only for the thing that hurts, amber only for
  pressure short of failure, teal for the healthy state. A lesson that uses
  magenta decoratively breaks the language for every other lesson.

## Verdict

**Send back** — report findings ordered by severity, each with the file, the
specific claim, and what would fix it. Leave `status: "review"`.

**Publish** — only when accuracy is verified and sections 2 and 3 genuinely
pass. Then update the record:

```json
"status": "published",
"publishedAt": "<today, ISO date>",
"review": {
  "passedAt": "<today, ISO date>",
  "reviewer": "review-lesson",
  "accuracyNotes": "Which claims were checked against which sources, and anything deliberately simplified."
}
```

`accuracyNotes` is not a formality. Write what you verified and what you chose
to simplify, so the next person to touch this lesson knows what was already
settled.

Finish with `npm run content:build` and confirm zero errors.
