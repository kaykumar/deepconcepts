/**
 * Runs once per server start, before the first request is accepted.
 *
 * The search index costs ~2s to build and was paid by whichever reader
 * searched first after a deploy. Building it here moves that cost to startup,
 * where nobody is waiting on it.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getSearchIndex } = await import("./lib/content/store.ts");
  const t = performance.now();
  getSearchIndex();
  console.log(`search index warm in ${Math.round(performance.now() - t)}ms`);

  const { dbConfigured, migrate } = await import("./lib/db.ts");
  if (dbConfigured) {
    await migrate();
    console.log("database schema up to date");
  } else {
    console.log("no DATABASE_URL — running without accounts");
  }
}
