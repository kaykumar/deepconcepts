# Case law

Every rule in `SKILL.md` came from a lesson that shipped with the defect. The
rules are the instruction; these are the evidence. Read a case only when the
corresponding checklist line is unclear.

## Control-state carry-over — the dominant defect

The reader accumulates control state. A figure verified "at the setting its own
paragraph names" can still be false where the reader is standing.

- A writer carefully verified four lessons paragraph-by-paragraph and reported
  every number as read off a live run. It was telling the truth. Document-order
  replay found **33 defective claims** — 16 of 22 steps mismatched in one file.
  In another, one unrestored slider pair falsified every number across four
  sections, and the final claim passed **only by accident**, because two sliders
  happened to still hold the values it needed.
- `llm-continuous-batching` quoted a throughput pair true at `--max-num-seqs 64`
  while the prose had the reader at 256 — where the effect runs 0.4% in the
  OPPOSITE direction.
- `tcp-bufferbloat`: five quoted figures falsified by one unrestored slider
  (8 concurrent uploads, never reset).
- The subtlest variant is a CHECKBOX. `agentsec-sandbox-isolation-layers` pushed
  compliance to 100% to make a point, never restored it, and two sections later
  two claims both read 0.0%. A slider left wrong looks wrong; an unticked box is
  invisible.

## The paywall seam

Four of seven lessons in one batch had it. The writer stops at the marker and
mentally starts fresh; the reader does not.

- A preview ending "untick the nonce comparison" left it unticked, so the next
  section argued for four paragraphs that the nonce catches code injection while
  the panel read "logged in as the user, stopped at nothing".
- A preview ending "turn max-age as high as it goes and tick preload" silently
  inverted three later sections.

## The instrument contradicting the thesis

- `agentsec-injection-defense-limits` argued only structural restriction gives a
  guarantee — but at classifier threshold ≤8 the hero readout said **"never"**,
  the word reserved for that guarantee, with no decision-log branch to explain
  it. A reader dragging the slider would conclude the opposite of the lesson.
- `tcp-bufferbloat` had a verdict row going GREEN with no AQM and no shaper, at
  98% of line, under a section headed "A smaller buffer is not the fix". 1,009
  reachable states asserted the opposite of the heading.
- `postgres-index-bloat` was UNPUBLISHED: the pattern it calls pathological
  gives the smallest file (10.7 MB, 167 pages emptied) while the "healthy"
  pattern gives 15.0 MB and 0. The free preview's only instruction produced the
  opposite of what it claimed.

## Universal claims must be swept, not spot-checked

`rag-cosine-similarity-relevance` (free tier) said of the anisotropy slider:
"the ranks do not change. Not once, across the whole range." True at the default
where the author checked it. **False at eight of fifteen settings** — and the
previous paragraph had sent the reader to a failing one.

## When the instrument cannot show the thesis, suspect the readout

`llm-quantization` argued SmoothQuant migrates difficulty into the weights while
its readout showed error FALLING. The model was fine and the claim was true:
layer-output error is activation-weighted, and the smoothing vector is dominated
by the same salient-channel term AWQ uses, so it collects AWQ's benefit whatever
the weights do. An activation-weighted metric *structurally cannot* show
difficulty landing in the weights. Adding an unweighted weight-tensor error
readout turned the paper's sentence into a monotone number.

## When the instrument disagrees with received wisdom, publish the disagreement

`kafka-static-membership` called raising `session.timeout.ms` to 300 s the
documented fix, while the simulation showed cost going 1,447.7 → 2,161.2
partition-seconds — 50% WORSE, because the rebalances at the shorter timeout
were the only thing handing those partitions to anybody.

## Sources: verbatim, correctly located, and in scope

- A sentence attributed to RFC 8446 §11 is in Appendix C.3, with words added.
- `IW = min(4*SMSS, max(2*SMSS, 4380))` credited to RFC 5681 §3.1 — the string
  4380 appears nowhere in RFC 5681. It is RFC 3390 §1, and it says MSS not SMSS.
- RFC 7567 §2.1 quoted ending "...do not control the overall queue size." The
  sentence continues "or the sizes of individual queues."
- A genuine MCP `MUST` about showing the exact command applied to the wrong
  dialog: it governs consent before connecting a new local server, not the
  per-tool-call prompt the paragraph was about.
- A fabricated Android quotation sitting directly beside a verbatim one — which
  is what made it hard to spot.

## Defaults and folklore — check the source, not the blog

- `autovacuum_vacuum_cost_limit` documented as 200; it is **-1**.
- `spark.sql.sortMergeJoinExec.buffer.in.memory.threshold` is widely quoted as
  4096. That was the Spark 2.2 value; it is now `Integer.MAX_VALUE - 15`
  (2,147,483,632), so the buffered side has no practical row bound by default.
- `net.core.rmem_max` is **4 MB** in mainline (`4 << 20` in `net/core/sock.c`),
  not the 212992 every tuning guide quotes.
- The Linux default qdisc is `pfifo_fast`; systemd ships `fq_codel`.

## Docs imprecise, source disagrees — a first-class finding

Kubernetes docs say metric-less pods are assumed "consuming 100% of the desired
value". `GetResourceReplicas` substitutes 100% of the **request**, so each adds
`1/target` before the ceiling — 1.25 at target 80%, 2 at 50%. The lesson had
faithfully reproduced the docs and was therefore wrong. State the divergence.

## Accessibility

- "1 blocks" — a plural noun after a count of one, in 49,896 of 254,016 states.
- The reverse, which no plural regex finds: "reader-1 read a source and now
  **carry** the instruction", wrong at one seed, at the page default.
- Two attention grids carrying `role="img"` with no accessible name, on the
  figure carrying the whole lesson.
- `role="table"` whose rows have cells with no `role="cell"` announces as empty
  rows.

## Distinctions the instrument must not collapse

A matrix rendered an em dash both when a layer could NEVER be in an action's
path and when the reader had simply switched it off, and the headline readout
counted the union — so turning everything off read 10, while the prose explained
that number as one structural case.

## Quizzes

- Feedback sent the reader to reproduce a result "with the URI check on", where
  that row is refused; it only transfers with the handler checking nothing.
- Two quiz stems were impossible under their own statement.
- One marked-correct option was wrong under its own premise.

## Simulation bugs found only by sweeping

- In-flight double-counting wedged a sender at exactly 0.00 Mbps in 164 of
  13,824 configurations — invisible at defaults.
- A `var` inside a send loop captured by a delivery closure delivered every
  segment with the last iteration's length, wedging every multi-segment config.
- A fast-forward assumed state goes constant; slow readers settle into limit
  cycles, so 14 configurations reported a partial transfer as a complete one.
- A longest-prefix substring search matched a one-character prefix almost
  anywhere, so a hero readout said "1 attacker token" with zero payload bytes.
