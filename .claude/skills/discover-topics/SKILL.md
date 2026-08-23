---
name: discover-topics
description: Find engineering concepts people repeatedly get wrong, capture the specific misconception and evidence of difficulty, and file them as classified concept records. Use when adding new topics to the DeepConcepts corpus or refreshing the write queue.
---

> Paths below assume the **engineering** corpus. The engine is corpus-parameterized: `CORPUS=<id>` selects `corpora/<id>/` (subjects and site identity in its `corpus.json`). For another corpus, substitute its directory — and use that subject's evidence standard, not this one's.

# Discover topics

Find concepts that engineers **repeatedly get wrong**, and file each as a concept
record in `corpora/engineering/concepts/`. You are not looking for topics that are hard to
learn. You are looking for topics people believe they already understand and
don't.

The output of this skill is a set of `status: "queued"` records, each carrying a
named misconception and real evidence. Writing the lesson is a separate skill.

## Before you search

Run `npm run content:build` and read `corpora/engineering/.index/queue.json`. Concepts that
are already queued with high `demand` were requested by published lessons — they
are better candidates than anything you will find by searching, because the
corpus itself is asking for them. Handle those first, then go looking.

Read every existing `corpora/engineering/concepts/*.json` slug, title and alias list. A
concept that already exists must be **updated**, never duplicated.

## Where to look, and what actually works here

Stack Overflow and Reddit block our crawler, so `WebFetch` and `WebSearch` fail
on them. Use these instead.

**Stack Exchange API** — the highest-signal source *when it is reachable*.
Votes and view counts are right there.

> **Known outage (2026-08-20):** this machine's IP is currently throttled.
> `api.stackexchange.com` returns a `Too Many Requests` HTML page rather than
> JSON, and `stackoverflow.com` / `dba.stackexchange.com` are blocked for
> `WebFetch` outright. Try it once; if you get HTML instead of JSON, move on.
> **Do not stall retrying it, and never fill the gap with a remembered or
> estimated vote count.** Use Hacker News via Algolia and the GitHub API
> below — both are working — plus primary docs and source. A record whose
> `evidence` is HN + GitHub + primary sources is completely acceptable; a
> record with an invented Stack Overflow number is corpus poison, because
> those figures are printed on the concept page as the justification for the
> topic existing.

```bash
curl -s --compressed "https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=votes&q=SEARCH+TERMS&site=stackoverflow&pagesize=10"
```

Read `score`, `view_count`, `answer_count`, `is_answered`, `title`, `link`. A
question with high views and a *low* score, or many answers that contradict each
other, is a stronger signal than a high-score canonical — it means people keep
arriving and leaving unsatisfied. The API is rate-limited without a key; check
`quota_remaining` in the response.

**Hacker News via Algolia** — good for "why is X like this" discussions.

```bash
curl -s "https://hn.algolia.com/api/v1/search?query=SEARCH+TERMS&tags=story&hitsPerPage=10"
```

Read `points`, `num_comments`, `title`, `objectID` (URL is
`https://news.ycombinator.com/item?id=<objectID>`). Comment count far exceeding
points means an argument, which usually means a misconception.

**GitHub** — issues on the project itself show where the docs failed.

```bash
curl -s "https://api.github.com/search/issues?q=SEARCH+TERMS+in:title+is:issue&per_page=10&sort=reactions"
```

**WebSearch** — works for blogs, vendor docs and official documentation. Use it
to find the "X explained" posts that keep getting written; a concept that gets
re-explained every year by a different author is a concept the docs fail at.
Also use it to find the official doc page and read what it *omits*.

**Reddit** — the JSON endpoint returns 403 and the crawler is blocked. You can
sometimes reach threads through `WebSearch` with the subreddit in the query, but
treat Reddit as optional, and never invent scores for it.

## What makes a candidate

Keep it only if you can complete this sentence with something specific and
falsifiable:

> Engineers believe **X**, but actually **Y**, and it costs them **Z**.

"Spark shuffle is confusing" fails. "Engineers believe raising
`spark.sql.shuffle.partitions` fixes skew, but a single key hashes to one
partition regardless of the count, so the stage clock never moves" passes.

Reject a candidate when:

- the confusion is about API surface rather than mechanism (that is a docs
  problem, not a lesson),
- the answer is a single sentence with nothing to manipulate,
- there is nothing that changes when a reader changes a parameter — no
  simulation means no lesson.

## Deduplicating

Before writing a record, check the new concept against every existing slug,
title and alias. Aliases are globally unique; the build fails if two concepts
claim the same one.

**Aliases must be unambiguous across the whole corpus, not just within your
technology.** They are resolved corpus-wide, so a generic term claimed by one
concept hijacks it everywhere. "partition count", "chunk size", "shuffle",
"vacuum", "memory limit", "cache", "throughput" are all wrong as aliases —
several technologies use each, and claiming one makes the linter tell a Spark
lesson to link to a Kafka concept. Good aliases are specific enough to be
unique: a config key (`spark.sql.shuffle.partitions`), an exception class
(`ConcurrentAppendException`), a proper noun (`Leiden`), or a full phrase
(`consumer group rebalance`).

- Same mechanism, different words → update the existing record. Add the new
  evidence to its `evidence` array and add the new phrasing to `aliases`.
- Narrower case of an existing concept → new record with a `part-of` edge to
  the parent, not a duplicate.
- Commonly confused with an existing concept → new record plus a
  `contrasts-with` edge in **both** directions.

## Writing the record

One file per concept at `corpora/engineering/concepts/<slug>.json`. Slug is kebab-case and
permanent — it is the URL. The full field reference is `lib/content/schema.ts`;
read it rather than copying an older record's shape from memory.

```json
{
  "slug": "kafka-consumer-rebalancing",
  "title": "Kafka Consumer Rebalancing",
  "aliases": ["rebalance", "consumer group rebalance", "stop-the-world rebalance"],
  "technology": "Kafka",
  "subsystem": ["consumer", "group coordination"],
  "difficulty": 4,
  "readMinutes": 13,
  "status": "queued",
  "tier": "pro",
  "summary": "One sentence naming the mechanism, not the topic.",
  "misconception": "The specific wrong belief, and what it costs.",
  "edges": [
    { "slug": "kafka-consumer-groups", "kind": "prerequisite", "note": "why" }
  ],
  "evidence": [
    {
      "url": "https://stackoverflow.com/questions/...",
      "source": "stackoverflow",
      "signal": "31 votes, 48,000 views",
      "weight": 48000,
      "note": "What this source shows about the confusion.",
      "capturedAt": "2026-08-12"
    }
  ],
  "discoveredAt": "2026-08-12"
}
```

Rules that matter:

- **Never invent a signal.** Every number in `signal` must come from a response
  you actually read. If you could not retrieve a count, say what you did see
  ("top result for this query, no score available") rather than guessing one.
  Fabricated evidence is worse than no evidence — the numbers are shown to
  readers on the concept page as the justification for the topic existing.
- `weight` is the number you want ranking to use — usually views, since votes
  under-count silent readers.
- `difficulty` 1–5: 5 means senior engineers get this wrong in production.
- `tier`: `pro` by default. Mark `free` only for a concept that works as an
  entry point for people who have never seen the site.
- Add `prerequisite` edges generously. They are the learning graph, and the site
  lays the graph out left-to-right by prerequisite depth.

## Finish

Run `npm run content:build`. It validates every record, creates stubs for any
edge target you referenced that does not exist yet, and prints the write queue
ranked by inbound demand.

Then report: what you added, what you updated, what you rejected and why, and
the top of the queue.
