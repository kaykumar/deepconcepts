/**
 * Membership storage. Uses Node's built-in SQLite so there is no native module
 * to compile and no database to run — the file lives at data/deepconcepts.db.
 *
 * The schema is deliberately Postgres-shaped (no SQLite-only types) so moving
 * to Postgres later is a driver swap, not a rewrite.
 */

import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "data");
const FILE = process.env.DATABASE_FILE ?? join(DIR, "deepconcepts.db");

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  mkdirSync(DIR, { recursive: true });
  db = new DatabaseSync(FILE);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  migrate(db);
  return db;
}

function migrate(d: DatabaseSync) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id                TEXT PRIMARY KEY,
      email             TEXT NOT NULL UNIQUE,
      password_hash     TEXT NOT NULL,
      tier              TEXT NOT NULL DEFAULT 'free',
      stripe_customer_id     TEXT,
      stripe_subscription_id TEXT,
      -- Unix seconds. Access survives to the end of a cancelled period.
      period_end        INTEGER,
      created_at        INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id         TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

    -- Which concepts a reader has finished, so the graph can show a frontier.
    CREATE TABLE IF NOT EXISTS progress (
      user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      slug         TEXT NOT NULL,
      completed_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, slug)
    );

    -- Stripe events already handled, so a redelivered webhook is a no-op.
    CREATE TABLE IF NOT EXISTS billing_events (
      id           TEXT PRIMARY KEY,
      type         TEXT NOT NULL,
      received_at  INTEGER NOT NULL
    );
  `);
}

export interface User {
  id: string;
  email: string;
  tier: "free" | "pro";
  period_end: number | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
}

const now = () => Math.floor(Date.now() / 1000);

/** A subscription that has been cancelled still reads until the period ends. */
export function isMember(u: User | null): boolean {
  if (!u) return false;
  if (u.tier !== "pro") return false;
  return u.period_end === null || u.period_end > now();
}

export function findUserByEmail(email: string): (User & { password_hash: string }) | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.toLowerCase().trim());
  return (row as (User & { password_hash: string }) | undefined) ?? null;
}

export function findUserById(id: string): User | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id);
  return (row as User | undefined) ?? null;
}

export function createUser(email: string, passwordHash: string, id: string): User {
  getDb()
    .prepare(
      "INSERT INTO users (id, email, password_hash, tier, created_at) VALUES (?, ?, ?, 'free', ?)",
    )
    .run(id, email.toLowerCase().trim(), passwordHash, now());
  return findUserById(id)!;
}

export function setMembership(
  userId: string,
  fields: {
    tier: "free" | "pro";
    periodEnd?: number | null;
    customerId?: string | null;
    subscriptionId?: string | null;
  },
) {
  getDb()
    .prepare(
      `UPDATE users SET tier = ?,
         period_end = COALESCE(?, period_end),
         stripe_customer_id = COALESCE(?, stripe_customer_id),
         stripe_subscription_id = COALESCE(?, stripe_subscription_id)
       WHERE id = ?`,
    )
    .run(
      fields.tier,
      fields.periodEnd ?? null,
      fields.customerId ?? null,
      fields.subscriptionId ?? null,
      userId,
    );
}

export function findUserByCustomerId(customerId: string): User | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE stripe_customer_id = ?")
    .get(customerId);
  return (row as User | undefined) ?? null;
}

// --- sessions ---------------------------------------------------------------

const SESSION_DAYS = 30;

export function createSession(userId: string, id: string): { id: string; expires: Date } {
  const expires = now() + SESSION_DAYS * 86400;
  getDb()
    .prepare("INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .run(id, userId, now(), expires);
  return { id, expires: new Date(expires * 1000) };
}

export function userForSession(sessionId: string): User | null {
  const row = getDb()
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .get(sessionId, now());
  return (row as User | undefined) ?? null;
}

export function deleteSession(sessionId: string) {
  getDb().prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}

// --- progress ---------------------------------------------------------------

export function markRead(userId: string, slug: string) {
  getDb()
    .prepare(
      `INSERT INTO progress (user_id, slug, completed_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id, slug) DO NOTHING`,
    )
    .run(userId, slug, now());
}

export function unmarkRead(userId: string, slug: string) {
  getDb().prepare("DELETE FROM progress WHERE user_id = ? AND slug = ?").run(userId, slug);
}

export function readSlugs(userId: string): Set<string> {
  const rows = getDb()
    .prepare("SELECT slug FROM progress WHERE user_id = ?")
    .all(userId) as { slug: string }[];
  return new Set(rows.map((r) => r.slug));
}

// --- webhook idempotency ----------------------------------------------------

/** Returns false if this event was already applied. */
export function recordBillingEvent(id: string, type: string): boolean {
  try {
    getDb()
      .prepare("INSERT INTO billing_events (id, type, received_at) VALUES (?, ?, ?)")
      .run(id, type, now());
    return true;
  } catch {
    return false;
  }
}
