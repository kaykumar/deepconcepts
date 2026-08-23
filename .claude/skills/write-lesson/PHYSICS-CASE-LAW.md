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
