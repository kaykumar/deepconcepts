# Physics case law

Incidents from this corpus only. Same format as CASE-LAW.md: what shipped (or
nearly shipped), what caught it, the rule it hardened.

## mech-force-and-motion — the verdict's fall-through was the thesis breach

The hero readout classified the final state as: never moved / stopped /
cruising (μ>0) / gaining / **else** "constant with nothing acting on it".
The else looked safe — until a 2,688-state sweep found 366 reachable states
landing in it wrongly: a block *still decelerating* when the 8 s window ends
(drain slower than the window) and a block *held still by static friction
under an applied force*. Both got the lesson's strongest sentence — "nothing
acting on it" — while a force was acting. Replay of the prose path (22/22)
never touched these states; only the sweep did.

**Rule:** classify a verdict by exhaustive case over the final state, never
by fall-through. The strongest sentence in the lesson gets an explicit
condition (`fricMax === 0 && after === 0`), and the sweep asserts the
sentence is unreachable anywhere else. "Still slowing when the clock runs
out" is a state your window WILL produce; give it its own words.

## mech-force-and-motion — log keyed on state change missed the rate change

The decision log emitted an entry when the block's state changed
(still/held/gaining/draining/cruising). When the push (9.8 N) handed over to
a smaller after-force (2.0 N) at μ=0, the state stayed "gaining", so the new
acceleration — the number the quiz feedback explicitly told the reader to
watch — never appeared. Caught by a replay assert on the log's text, not by
any readout check.

**Rule:** the log must emit on any change the prose narrates — force
handovers included — not only on qualitative state changes. And every "watch
the log say X" claim in prose or quiz feedback gets a substring assert in
replay.

## mech-force-and-motion — whole-run words in per-phase surfaces (review round 1)

Two defects with one root, found by the reviewer's 4,480-state sweep after
the writer's 2,688-state sweep passed (the writer's grid never combined a
sub-static push with a moving after-force):

1. The "net force while pushing" readout was computed from a whole-run flag
   (`everMoved || push > fricMax`), so a run moved only by the after-force
   showed a negative net for a phase in which the block stood still —
   push=0 N, after=0.5 N read "−0.49 N" where the truth is 0.00 N.
2. The static-hold log line ended "the block never moves" — a whole-run
   claim emitted per-phase, false in every run where the after-force later
   moved it.

**Rule:** a readout or log line scoped to one phase must be computed from
that phase's state alone, and its words may only claim that phase ("the
block stays put"), never the run ("never moves") — whole-run words belong
to the verdict. And a sweep grid must include the cross terms the prose
never visits; the defect lived exactly in push≤μmg × after>μmg.

## mech-force-and-motion — the orbit example asserted force-acting-yet-velocity-constant

Prose explained the floating wrench as "with nothing pushing back, the
wrench simply keeps the velocity it has" — in a sentence that itself
admitted gravity still acts. Velocity in orbit changes direction
continuously; the wrench floats because astronaut and wrench share the same
free-fall acceleration. The broken sentence would have planted the exact
gravity-in-orbit confusion the FCI probes, on the page meant to remove it.

**Rule:** every real-world example in a physics lesson gets the same
force-inventory treatment as the sim: list the forces on each body, then
say what follows. An example that contradicts the law being taught is a
defect of the same severity as a wrong readout.

## mech-heavier-falls-faster — a vivid ratio asserted on the disputed side of its own source

The lesson cited NASA's Apollo 15 hammer-feather page as evidence and — 
correctly — left the feather's mass unstated, because NASA and NSSDC figures
disagree and a real falcon feather's plausible mass (~1–2 g) is far from the
0.03 kg in the record. Then one sentence quietly took a side anyway: "A
thousand-fold mass ratio, and the vacuum never noticed it." Against the
cited page's own 1.32 kg / 0.03 kg, the ratio is 44:1 — the vivid number was
off by ~23× relative to the only citable figure. Caught by fetching the
evidence URL and dividing; no simulation check could have seen it.

**Rule:** a flagged source discrepancy quarantines every number it touches —
including derived ones like ratios, not just the disputed figure itself. If
the mass is too disputed to print, so is the mass ratio. Write the sentence
so it is true under every reading of the sources ("kilograms of hammer
against a feather"), or cite the side you take. And review must open the
evidence URLs: the defect was visible only by comparing prose against the
lesson's own citation.

## mech-third-law-collisions — the formatter branched on one value and rounded another (review round 1)

The writer fixed "1000.00 nm/s" dust in the velocity ladder with a 0.9995
promotion threshold — structurally sound; the reviewer's sweep proved
sub-units can never print "1000.00" there. But the sibling formatters kept
the same defect class: `fmtForce` chose its unit branch on the raw float
(`if (N >= 1e6) … MN`) and then printed `snap(N/1e3).toFixed(1)`. A state
whose force is algebraically exactly 1 MN can float-land at
999,999.99999999 N, miss the MN branch, and have snap-plus-toFixed round it
back up — both heroes read **"1,000.0 kN"**. Reachable, from a numeric scan
of all 72.65M slider states for boundary bands, then driving the real
`render()` at the hits: truck 1,000 kg at 30 m/s, car 2,000 kg at 30 m/s,
e 0.25, dt 0.05 prints "1,000.0 kN"; truck 5,000 kg at 20 m/s, car
4,000 kg at 30 m/s, e 0.80 prints "1,000.0 kJ" at every contact time. The
same true value printed two different strings at different states
("1.00 MN" elsewhere) — the exact promise the sim's own snap() comment
made ("one true value always prints one string"). A uniform sweep grid
never landed on the bands; only solving for the boundary states found them.

**Rule:** the unit branch and the printed digits must be computed from one
value rounded the way the display rounds — promote when the *display*
value rounds past the boundary (the ladder's 0.9995 fix, generalised), not
when the raw float clears it. And a "no dust at unit boundaries" check
must construct the boundary states — solve for slider settings whose true
value lies within half a printed digit of each formatter's thresholds and
drive those — because no affordable uniform grid will land on them.

## thermo-heat-vs-temperature — readMinutes claimed 8 for a 15-minute page

Every physics figure on the page survived a 66-check document-order replay
and a 12,120-state sweep untouched — the record's metadata was the defect.
The writer set `readMinutes: 8` on 2,305 words of prose (script and style
stripped) plus roughly twenty instructed control manipulations. The corpus's
one published calibration point (mech-force-and-motion: 1,500 words, 10
minutes) puts this page near 15; an independent estimate (200 wpm reading
plus ~8 s per instructed interaction) lands at 14. Eight was not a rounding
of anything measurable. Corrected to 14 at publication.

**Rule:** readMinutes is a measured quantity like any other readout: strip
markup, count words, divide by the corpus's demonstrated effective rate
(~150 wpm including interaction time), and round. The reviewer recomputes
it the same way and treats a large shortfall as a defect — an interactive
lesson billed at half its real length breaks the reader's trust before the
first slider moves.
