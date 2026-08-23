#!/usr/bin/env node
/**
 * Over-the-wire check that every lesson is served whole to everyone.
 *
 * The site had a paywall once. The risk now is a gate creeping back in, or a
 * lesson quietly serving only half of itself, so these checks fetch real
 * pages as an anonymous reader and assert on what actually arrives.
 *
 *   npm run dev            # in another shell (or BASE=https://... for prod)
 *   node scripts/smoke.mjs
 */

const BASE = process.env.BASE ?? "http://localhost:3000";
const GATED = "/c/spark-aqe";
const FREE = "/c/spark-shuffle";
const GATED_PHRASE = "Coalescing only merges";
const FREE_PHRASE = "over-trusted setting";

let failures = 0;
function check(label, condition, detail = "") {
  const mark = condition ? "  ok  " : "FAIL  ";
  if (!condition) failures++;
  console.log(`${mark}${label}${detail ? ` — ${detail}` : ""}`);
}

async function get(path) {
  const res = await fetch(BASE + path, { redirect: "manual" });
  return { status: res.status, body: await res.text() };
}

try {
  await fetch(BASE, { signal: AbortSignal.timeout(4000) });
} catch {
  console.log("no server at " + BASE);
  process.exit(1);
}

const anon = await get(GATED);
check("anonymous reader gets the opening half", anon.body.includes(FREE_PHRASE));
check("anonymous reader ALSO gets the rest", anon.body.includes(GATED_PHRASE));
check("no membership gate is rendered", !anon.body.includes("for members"));
check("no sign-in link is rendered", !/href="\/(signin|join|account)"/.test(anon.body));

const freeLesson = await get(FREE);
check(
  "a lesson with no marker is complete",
  freeLesson.body.includes("Salting: make the atom smaller"),
);

const missing = await get("/c/not-a-real-concept-anywhere");
check("an unknown slug 404s", missing.status === 404, `got ${missing.status}`);

const stub = await get("/c/spark-broadcast-join");
check("a queued concept still has a page", stub.status === 200, `got ${stub.status}`);

for (const gone of ["/signin", "/join", "/account", "/api/progress"]) {
  const r = await get(gone);
  check(`${gone} is gone`, r.status === 404, `got ${r.status}`);
}

const search = await get("/api/search?q=job%20stuck");
check("search API answers", search.status === 200 && search.body.includes('"hits"'));

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures ? 1 : 0);
