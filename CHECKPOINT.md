# DeepConcepts — checkpoint 2026-08-22

## State
118 concepts · **101 published** · 7 at review · 10 queued · 112 lessons.
Build 0 errors / 0 warnings. Smoke 26/26. **No paywall** — every lesson free and served whole;
smoke tests are inverted to guard that (anonymous gets BOTH halves, no gate renders).

## At review
  - ebpf-verifier
  - k8s-deployments-replicasets
  - k8s-network-policy
  - postgres-index-bloat
  - rag-embedding-dimensions
  - spark-sort-merge-join
  - tcp-window-scaling

## Queued
  - ebpf-hooks-and-enforcement
  - k8s-cluster-autoscaler
  - k8s-cpu-manager-static
  - llm-linear-attention
  - postgres-table-partitioning
  - sec-credential-stuffing
  - spark-driver-memory
  - tcp-bbr
  - tcp-cubic
  - tcp-ecn

## BLOCKED — needs the author, not a gate
`ebpf-verifier` was SENT BACK by `gate-ebpf`. One blocking defect: the panel's loader stage models
only the CAP_BPF gate and the size cap, but real `bpf_prog_load()` also refuses a perfmon program
type without CAP_PERFMON and a net_admin type without CAP_NET_ADMIN (verified in mainline
`kernel/bpf/syscall.c` — `is_net_admin_prog_type` / `is_perfmon_prog_type` checks sit together
before helper resolution). Two reproduction instructions therefore ask the reader to produce a
rejection a real kernel would not produce. Verified fix that changes no quoted number: use
`socket_filter` as the program type (neither perfmon nor net_admin). Everything else in the lesson
is strong — gate's own replay 162/162, 9,640-state sweep clean, all v7.2 citations hold.

## This session
- **Paywall removed.** Gate component deleted, tier UI gone, JSON-LD `isAccessibleForFree: true`.
- **/graph rebuilt** from a 113-node/666-edge hairball into a reading path by prerequisite depth.
- **/about added**, links wired through `lib/site.ts` (EDIT THAT FILE for GitHub/LinkedIn).
- **Full SEO**: metadataBase, canonicals, OG/Twitter, sitemap (103 URLs), robots, JSON-LD,
  noindex on stubs and unbounded URL spaces.
- **Chief-critic audit** fixed: 2.5s whole-site freeze every 60s (search index rebuilt on the
  event loop under a TTL — now built once in production); search ranked unpublished lessons above
  published; PMI low-count bias; 10 lessons leaking gated quiz answer keys.
- **New areas**: Agentic Security (10/10 written), Linux kernel (eBPF).

## Standing facts
- Stack Exchange is BACK (the outage note in discover-topics was stale and is removed).
- `MAX_CALL_FRAMES` is 16 at v7.2, was 8 through v7.1 — version-pin it.
- `lsm=bpf` is NOT required; `bpf` is last in every default `CONFIG_LSM` string.
- `net.core.rmem_max` is 4 MB in mainline, not 212992.
- Spark's sort-merge buffer threshold is `Integer.MAX_VALUE - 15`, not 4096.
- Linux default qdisc is `pfifo_fast`; systemd ships `fq_codel`.
