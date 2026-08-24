# Checkpoint — 2026-08-24, usage limit approaching

## Physics corpus build-out (in flight)
- Topic map COMPLETE and pushed: 33 concepts, 5 subjects, PER-cited (0ff8481, d1740e9).
- Lessons at status "review", written+self-verified, awaiting gate verdicts:
  - mech-heavier-falls-faster  -> reviewer: review-physics-1 (running)
  - em-current-consumed        -> reviewer: review-physics-2 (running)
  - thermo-heat-vs-temperature -> reviewer: review-physics-3 (running)
  - wave-speed-and-medium      -> reviewer: review-physics-4 (running)
- Still writing: w-thirdlaw (mech-third-law-collisions). Resume with SendMessage if it stalls.
- On each reviewer PASS: record flips to published; then commit + push (both sites deploy);
  verify on https://physics.deepconcepts.dev. On SEND BACK: relay defects to the writer
  agent by name (they retain context), fix->review->re-review loop as done for lesson 1.
- Reviewer brief pattern: see spawn prompts for review-physics-2/3/4 in transcript;
  writer brief: scratchpad/writer-brief.md; record brief: scratchpad/record-brief.md.

## Live state
- deepconcepts.dev: engineering corpus, 101 published, accounts+feedback live.
- physics.deepconcepts.dev: 1 published lesson, 33 concepts, 5 subject tiles.
- Same repo, CORPUS env selects corpora/<id>. Railway project invigorating-learning:
  services deepconcepts, deepconcepts-physics (+ stray empty "physics" service, deletable).
