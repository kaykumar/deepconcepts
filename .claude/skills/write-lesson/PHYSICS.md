# Physics addendum — read this whole file when CORPUS=physics

The house method is unchanged: one named misconception per lesson, a
manipulable simulation the prose narrates, document-order replay before
review. What changes is what counts as evidence and what counts as verified.
Everything below overrides the engineering rules where they conflict.

## Evidence standard

- **Primary source** means a derivation you carry out and check against the
  analytic solution, a constant from CODATA, or a standard textbook result
  (Halliday/Resnick, Feynman, Young & Freedman) — cited by edition and
  section. Never a tutorial site, never a video.
- **Misconception evidence** comes from physics-education research, which is
  richer than anything engineering has: the Force Concept Inventory and its
  successors (BEMA, TUG-K, HTCE), Hestenes/Halloun, McDermott's group at
  Washington. Cite the instrument or paper. A misconception that appears on
  the FCI needs no further proof that people hold it.
- The `evidence[].source` field: use `"docs"` for textbooks, `"other"` for
  research instruments and papers, with the citation in `signal`.

## Simulation standard

- **Every displayed formula passes dimensional analysis.** If the sim prints
  `v = 12.4`, the label carries the unit, and the computation's units are
  written as a comment above it in the script.
- **Limiting cases are mandatory asserts.** Every sim must reproduce at least
  two known limits, stated in a comment and checked in replay: the pendulum
  reduces to T = 2π√(L/g) within tolerance at small angle; with friction at
  zero, energy is conserved to numerical precision; at v ≪ c the relativistic
  result matches the classical one. A sim with no checkable limit is not a
  physics sim, it is an animation.
- **Numerical integration is declared.** Name the integrator (semi-implicit
  Euler is the default; RK4 where stiffness demands it), the timestep, and in
  a comment the error behavior the reader might notice. Never integrate with
  plain explicit Euler in an energy-conserving system — the energy drift is a
  falsehood the reader can see.
- **Quoted numbers get tolerances.** Engineering lessons assert exact
  integers; physics readouts come from integration, so prose quotes a value
  and replay asserts `|readout − value| ≤ tol` with the tolerance chosen from
  the integrator's actual error, not from what passes.
- Sims that animate must still be **replayable without a display**: drive all
  state from a `step(dt)` function that `requestAnimationFrame` merely calls,
  so the harness can call it directly. Do not put physics in the frame
  callback.

## Prose standard

- Reader is a student, not an operator: define every symbol at first use,
  prefer numbers with units over symbols where either would do, and never
  say "obviously" or "simply".
- The misconception is stated in the student's own words first, and the
  lesson must show the reader the situation where their intuition *is* right
  (there almost always is one) before the situation where it breaks. The
  impetus theory is locally correct in a world with friction; say so, then
  remove the friction with a slider.
- Units are non-negotiable in readouts, axis labels, and prose. "9.8" is
  wrong; "9.8 m/s²" is right.

## What does not transfer

Engineering CASE-LAW.md is evidence from a different court. Do not cite it.
Physics case law starts empty and accumulates from this corpus's own
incidents, in `PHYSICS-CASE-LAW.md`, same format.
