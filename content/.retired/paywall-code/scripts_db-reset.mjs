#!/usr/bin/env node
/** Drops the local membership database. Accounts and progress, not content. */

import { rmSync, existsSync } from "node:fs";
import { join } from "node:path";

const base = process.env.DATABASE_FILE ?? join(process.cwd(), "data", "deepconcepts.db");
let removed = 0;
for (const suffix of ["", "-wal", "-shm"]) {
  const f = base + suffix;
  if (existsSync(f)) {
    rmSync(f);
    removed++;
  }
}
console.log(removed ? `Removed ${removed} file(s). Accounts are gone.` : "Nothing to remove.");
