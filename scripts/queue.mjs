#!/usr/bin/env node
/**
 * What to write next, ranked by how much the published corpus already depends
 * on it. Demand comes from inbound [[links]] and typed edges in published
 * lessons, so the material that exists decides what is missing.
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const { CORPUS_ROOT } = await import("../lib/corpus.ts");
const file = join(CORPUS_ROOT, ".index", "queue.json");
if (!existsSync(file)) {
  console.error("No index yet. Run: npm run content:build");
  process.exit(1);
}

const queue = JSON.parse(readFileSync(file, "utf8"));
if (queue.length === 0) {
  console.log("Nothing queued — every concept in the graph has a lesson.");
  process.exit(0);
}

const width = Math.max(...queue.map((q) => q.slug.length));
console.log(`${queue.length} concepts without a published lesson\n`);
for (const q of queue) {
  const demand = q.demand ? `${q.demand}x` : "  ·";
  const from = q.referrers.length ? `  <- ${q.referrers.join(", ")}` : "";
  console.log(
    `  ${demand.padStart(3)}  ${q.slug.padEnd(width)}  ${q.status.padEnd(8)} ${q.technology}${from}`,
  );
}
console.log(
  "\nWrite the top one with the write-lesson skill, then gate it with review-lesson.",
);
