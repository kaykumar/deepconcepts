# DeepConcepts

Interactive explainers for the engineering mechanisms people get wrong in
production. Each lesson is a simulation the reader operates — change a
parameter, watch the mechanism react — not prose with diagrams.

Concepts form a **web**: lessons link each other inline, links to concepts that
do not exist yet still resolve (to a stub page), and inbound links are what
ranks the writing queue. The corpus decides what to write next.

## How the pieces fit

The content pipeline is **you and Claude Code agents, run locally**. There is no
scheduled service to deploy. The site's job is to serve the corpus behind a
membership.

```
.claude/skills/discover-topics  →  corpora/engineering/concepts/*.json   (classified records)
.claude/skills/write-lesson     →  corpora/engineering/lessons/*.html    (interactive lessons)
.claude/skills/review-lesson    →  status: published         (quality gate)
        ↓
npm run content:build           →  validates, stubs dangling links, ranks the queue
        ↓
Next.js app                     →  serves it, gated by membership
```

## Running it

```bash
npm install
npm run content:build     # validate the corpus and build the graph index
npm run dev               # http://localhost:3000
```

Nothing else is required to read: no database, no accounts. Runtime
dependencies are Next, React, Auth.js and `pg`. Node 22.12 or newer.

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the site |
| `npm run content:build` | Validate the corpus, stub dangling links, write the index |
| `npm run content:check` | Validate only, no writes — use in CI |
| `npm run queue` | What to write next, ranked by inbound demand |
| `npm run build` | Content build + production build |
| `npm run smoke` | Fetch real pages from a running server and assert every lesson is served whole |

## Adding a lesson

```
/discover-topics            # find concepts, capture misconceptions + evidence
npm run queue               # see what the corpus is asking for
/write-lesson spark-broadcast-join
/review-lesson spark-broadcast-join
```

`discover-topics` uses the Stack Exchange, HN Algolia and GitHub APIs over
`curl` — Stack Overflow and Reddit block the crawler, so `WebFetch` does not
work on them. That is documented in the skill.

## The corpus

**`corpora/engineering/concepts/<slug>.json`** — the classification record and graph node.
Technology, subsystem path, difficulty 1–5, read time, tier, typed edges
(`prerequisite`, `next`, `contrasts-with`, `part-of`, `mentions`), and the
evidence that engineers actually struggle with it. Schema and validation live in
`lib/content/schema.ts`.

Two fields carry the product:

- **`misconception`** — the specific wrong belief the lesson exists to break.
  Not a topic. It is shown to readers at the top of every lesson.
- **`evidence`** — real URLs with real vote and view counts, shown on the page
  as the justification for the topic existing. Never fabricate a number here.

**`corpora/engineering/lessons/<slug>.html`** — an HTML fragment with prose and inline
simulations. Authoring rules are in `.claude/skills/write-lesson/SKILL.md`; the
build enforces the mechanical ones.

### Links

Write `[[slug|link text]]` inline. The build resolves every link. A target with
no record gets a stub file with `status: "queued"`, so **the link always
works** — and the stub's inbound-link count is its priority in the queue.

`npm run content:build` also lints for the reverse problem: a lesson that names
a known concept repeatedly without ever linking it.

### What the build refuses to ship

- Unscoped CSS in a lesson (every selector must contain a `.dc-` class)
- External scripts, stylesheets, `fetch`, storage APIs, iframes
- A lesson with no interactive control
- A `pro` lesson with no `<!--PAYWALL-->` marker, or a marker mid-section
- A prerequisite cycle, a duplicate alias, a published concept with no lesson

## Search

Readers arrive with a symptom, not a concept name — "job stuck at 99%",
"ConcurrentAppendException", "table not shrinking after delete". Searching
titles would be useless for all three, so search runs over the language of the
problem instead.

Every concept record carries a **`symptoms`** array: the error strings, log
lines and plain phrasings someone actually types. Those plus `misconception`
are the highest-weighted fields in the index.

`lib/content/search.ts` implements BM25F over weighted fields, plus a
co-occurrence map built from the corpus itself: terms that appear together far
more than their individual rarity predicts become associated, so "slow" reaches
"skew" and "stuck" reaches "straggler" without anyone maintaining a thesaurus.
Expanded terms score at roughly a third weight, so they break ties rather than
decide rankings, and the results page tells you when a match came from
expansion.

This is lexical retrieval with learned expansion — **not** vector embeddings. It
is fully offline, has no dependencies, and needs no API key. To upgrade later,
embed each doc's weighted text at build time and blend cosine similarity into
the score in `search()`; the field weighting and the `symptoms` data stay useful
either way.

Search is in the masthead on every page (press `/` to focus) and at `/search`.

**When adding a lesson, fill in `symptoms`.** A concept without it is findable
only by name, which defeats the point.

## Free, all of it

Every lesson is served whole to every reader, signed in or not. There is no
paywall. Accounts are optional and exist only to remember what a reader has
read and saved: sign in with Google or LinkedIn (Auth.js, JWT sessions), a
`users` / `identities` / `progress` / `bookmarks` schema in Postgres that
`instrumentation.ts` migrates at startup, and a dismissable nudge after the
third lesson. With no `DATABASE_URL` the whole feature is absent — see
`.env.example`. The `<!--PAYWALL-->` marker is still written into lesson files
because the build uses it as a structural check (the simulation script has to
sit above it, and nothing above it may drive an element below it), but the
page joins both halves before sending them.

## Deploying

A plain Node process: `npm run build` then `npm start`, honouring `PORT`. Set
`NEXT_PUBLIC_SITE_URL` to the public origin **before building** — canonicals,
Open Graph, robots and the sitemap are baked in at build time. The search
index (~2s) is built at startup by `instrumentation.ts`, so keep one process
alive rather than scaling to zero.

## Design

The palette is functional. Magenta is always the thing that hurts — the
straggler, the hot partition, the blocked rule. Amber is pressure short of
failure: spill, lag, backpressure. Teal is the balanced state. Readers learn the
language once and carry it into every new simulation.

Shared simulation chrome lives in `app/globals.css` under the `.dc-` namespace
so lessons only write what is specific to their own mechanism, and a new lesson
is legible before it is read.

## Layout

```
app/                  Next.js App Router — pages and the search route
components/           Hero simulation, lesson runtime, concept cards
lib/corpus.ts         Corpus selection: CORPUS=<id> picks corpora/<id> (default engineering)
lib/content/          Schema, [[link]] markup, corpus loader, graph and search
lib/site.ts           Site name, author and profile links
lib/auth.ts           Sign in with Google / LinkedIn (optional)
lib/db.ts             Postgres: users, progress, bookmarks (optional)
instrumentation.ts    Warms the search index before the first request
corpora/              One directory per corpus (engineering, physics): corpus.json + concepts + lessons
scripts/              Content build, queue, replay harness, smoke test
.claude/skills/       The pipeline agents
```
