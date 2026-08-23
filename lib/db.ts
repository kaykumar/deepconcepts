/**
 * Reader accounts, progress and bookmarks, in Postgres.
 *
 * Everything here is optional: with no DATABASE_URL the site runs exactly as
 * it did without accounts — every lesson free, no sign-in button. That keeps
 * local development and a fresh deploy working before the database exists.
 *
 * The pool lives on globalThis for the same reason the search index does:
 * Next bundles each route separately and a module-level singleton would be
 * one pool per bundle.
 */

import { Pool } from "pg";

const URL = process.env.DATABASE_URL ?? "";

export const dbConfigured = URL.length > 0;

const G = globalThis as typeof globalThis & { __dcPool?: Pool };

function pool(): Pool {
  if (!dbConfigured) throw new Error("DATABASE_URL is not set");
  if (!G.__dcPool) {
    G.__dcPool = new Pool({
      connectionString: URL,
      max: 5,
      // Railway's internal network does not need TLS; public proxies do.
      ssl: /railway\.internal|localhost|127\.0\.0\.1/.test(URL) ? undefined : { rejectUnauthorized: false },
    });
  }
  return G.__dcPool;
}

export async function migrate(): Promise<void> {
  await pool().query(`
    create table if not exists users (
      id          bigserial primary key,
      email       text unique not null,
      name        text,
      image       text,
      wants_email boolean not null default false,
      created_at  timestamptz not null default now(),
      last_seen   timestamptz not null default now()
    );
    -- One person, several ways in. Google and LinkedIn sign-ins with the same
    -- email land on the same user row.
    create table if not exists identities (
      provider   text not null,
      sub        text not null,
      user_id    bigint not null references users(id) on delete cascade,
      created_at timestamptz not null default now(),
      primary key (provider, sub)
    );
    create table if not exists progress (
      user_id bigint not null references users(id) on delete cascade,
      slug    text not null,
      read_at timestamptz not null default now(),
      primary key (user_id, slug)
    );
    create table if not exists bookmarks (
      user_id    bigint not null references users(id) on delete cascade,
      slug       text not null,
      created_at timestamptz not null default now(),
      primary key (user_id, slug)
    );
    -- Per-lesson feedback from signed-in readers. Read with SQL for now;
    -- nothing on the site displays it. One row per reader per lesson,
    -- revisable, so the latest opinion wins.
    create table if not exists feedback (
      user_id    bigint not null references users(id) on delete cascade,
      slug       text not null,
      helpful    boolean,
      body       text not null default '',
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      primary key (user_id, slug)
    );
  `);
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  image: string | null;
  wantsEmail: boolean;
}

/**
 * Called on every sign-in. Finds the user by (provider, sub); failing that by
 * email, so a second provider attaches to the existing account; failing that
 * creates one. Returns the local user id.
 */
export async function upsertUser(u: {
  provider: string;
  sub: string;
  email: string;
  name?: string | null;
  image?: string | null;
}): Promise<number> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const known = await client.query<{ user_id: number }>(
      `select user_id from identities where provider = $1 and sub = $2`,
      [u.provider, u.sub],
    );
    // bigint comes back from pg as a string; normalise once here.
    let id = known.rows[0] ? Number(known.rows[0].user_id) : 0;
    if (!id) {
      const r = await client.query<{ id: number }>(
        `insert into users (email, name, image) values ($1, $2, $3)
         on conflict (email) do update set last_seen = now()
         returning id`,
        [u.email.toLowerCase(), u.name ?? null, u.image ?? null],
      );
      id = Number(r.rows[0].id);
      await client.query(
        `insert into identities (provider, sub, user_id) values ($1, $2, $3)
         on conflict do nothing`,
        [u.provider, u.sub, id],
      );
    }
    await client.query(
      `update users
         set name = coalesce($2, name), image = coalesce($3, image), last_seen = now()
       where id = $1`,
      [id, u.name ?? null, u.image ?? null],
    );
    await client.query("commit");
    return id;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

export async function getUser(id: number): Promise<User | null> {
  const r = await pool().query(
    `select id, email, name, image, wants_email from users where id = $1`,
    [id],
  );
  const row = r.rows[0];
  return row
    ? { id: Number(row.id), email: row.email, name: row.name, image: row.image, wantsEmail: row.wants_email }
    : null;
}

export async function setWantsEmail(userId: number, wants: boolean): Promise<void> {
  await pool().query(`update users set wants_email = $2 where id = $1`, [userId, wants]);
}

// --- progress ---------------------------------------------------------------

export async function markRead(userId: number, slug: string): Promise<void> {
  await pool().query(
    `insert into progress (user_id, slug) values ($1, $2) on conflict do nothing`,
    [userId, slug],
  );
}

export async function unmarkRead(userId: number, slug: string): Promise<void> {
  await pool().query(`delete from progress where user_id = $1 and slug = $2`, [userId, slug]);
}

/** Slugs the reader has marked read, newest first. */
export async function readSlugs(userId: number): Promise<Set<string>> {
  const r = await pool().query<{ slug: string }>(
    `select slug from progress where user_id = $1 order by read_at desc`,
    [userId],
  );
  return new Set(r.rows.map((x) => x.slug));
}

// --- bookmarks --------------------------------------------------------------

export async function addBookmark(userId: number, slug: string): Promise<void> {
  await pool().query(
    `insert into bookmarks (user_id, slug) values ($1, $2) on conflict do nothing`,
    [userId, slug],
  );
}

export async function removeBookmark(userId: number, slug: string): Promise<void> {
  await pool().query(`delete from bookmarks where user_id = $1 and slug = $2`, [userId, slug]);
}

export async function bookmarkSlugs(userId: number): Promise<Set<string>> {
  const r = await pool().query<{ slug: string }>(
    `select slug from bookmarks where user_id = $1 order by created_at desc`,
    [userId],
  );
  return new Set(r.rows.map((x) => x.slug));
}

// --- feedback ---------------------------------------------------------------

export interface Feedback {
  helpful: boolean | null;
  body: string;
}

export async function upsertFeedback(
  userId: number,
  slug: string,
  f: Feedback,
): Promise<void> {
  await pool().query(
    `insert into feedback (user_id, slug, helpful, body)
     values ($1, $2, $3, $4)
     on conflict (user_id, slug) do update
       set helpful = excluded.helpful, body = excluded.body, updated_at = now()`,
    [userId, slug, f.helpful, f.body],
  );
}

export async function getFeedback(userId: number, slug: string): Promise<Feedback | null> {
  const r = await pool().query(
    `select helpful, body from feedback where user_id = $1 and slug = $2`,
    [userId, slug],
  );
  return r.rows[0] ? { helpful: r.rows[0].helpful, body: r.rows[0].body } : null;
}
