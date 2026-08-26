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
    -- Role is authorised by ADMIN_EMAILS, not by hand-editing this column:
    -- the database is internal-only on Railway, so a role only settable by SQL
    -- would be a role nobody could ever grant themselves. See adminEmails().
    alter table users add column if not exists role text not null default 'reader';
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
  // Apply ADMIN_EMAILS on every boot, so granting the role is a deploy rather
  // than a sign-out-and-back-in. Without this an account that already exists
  // keeps 'reader' until its owner happens to re-authenticate, which for the
  // one person who needs the page is exactly the wrong moment to discover it.
  const admins = [...adminEmails()];
  await pool().query(
    `update users
        set role = case when email = any($1::text[]) then 'admin' else 'reader' end
      where role is distinct from (case when email = any($1::text[]) then 'admin' else 'reader' end)`,
    [admins],
  );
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
    // ADMIN_EMAILS is the single source of truth, in both directions: an
    // address removed from it loses the role at that person's next sign-in.
    // Storing the outcome anyway means the page can authorise from the row it
    // already loads, and a leaked env var alone is not a session.
    await client.query(`update users set role = $2 where id = $1 and role <> $2`, [
      id,
      adminEmails().has(u.email.toLowerCase()) ? "admin" : "reader",
    ]);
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


/** Addresses granted the admin role at sign-in, lower-cased. */
export function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export async function isAdmin(userId: number): Promise<boolean> {
  const r = await pool().query<{ role: string }>(`select role from users where id = $1`, [userId]);
  return r.rows[0]?.role === "admin";
}

export interface AdminStats {
  totals: { users: number; optedIn: number; admins: number; first: string | null; newest: string | null };
  byProvider: { provider: string; users: number }[];
  daily: { day: string; signups: number }[];
  engaged: { read: number; bookmarked: number; gaveFeedback: number };
  recent: {
    id: number; email: string; name: string | null; role: string;
    createdAt: string; lastSeen: string; wantsEmail: boolean;
    lessonsRead: number; bookmarks: number;
  }[];
  feedback: { email: string; slug: string; helpful: boolean | null; body: string; updatedAt: string }[];
}

/**
 * Everything the admin page shows, in one round trip per question.
 *
 * `daily` is generated from a date series rather than from the rows, so a day
 * with no signups is a zero in the chart instead of a missing bar — the shape
 * of "nobody joined for a week" is the point of looking.
 */
export async function adminStats(): Promise<AdminStats> {
  const db = pool();
  const [totals, byProvider, daily, engaged, recent, feedback] = await Promise.all([
    db.query(`select count(*)::int users,
                     count(*) filter (where wants_email)::int opted_in,
                     count(*) filter (where role = 'admin')::int admins,
                     min(created_at) first, max(created_at) newest
                from users`),
    db.query(`select provider, count(distinct user_id)::int users
                from identities group by provider order by users desc`),
    // "as day" is not optional: DAY is a keyword Postgres reads as an interval
    // qualifier, so a bare alias is a syntax error (42601) at that token. Every
    // other alias here happens to be safe; this one was shipped untested and
    // took the whole page down with it.
    db.query(`select to_char(d, 'YYYY-MM-DD') as day,
                     (select count(*)::int from users u
                       where u.created_at >= d and u.created_at < d + interval '1 day') as signups
                from generate_series(current_date - interval '29 days', current_date, interval '1 day') d
               order by d`),
    db.query(`select (select count(distinct user_id)::int from progress)  read,
                     (select count(distinct user_id)::int from bookmarks) bookmarked,
                     (select count(distinct user_id)::int from feedback)  gave_feedback`),
    db.query(`select u.id, u.email, u.name, u.role, u.created_at, u.last_seen, u.wants_email,
                     (select count(*)::int from progress  p where p.user_id = u.id) lessons_read,
                     (select count(*)::int from bookmarks b where b.user_id = u.id) bookmarks
                from users u order by u.created_at desc limit 50`),
    db.query(`select u.email, f.slug, f.helpful, f.body, f.updated_at
                from feedback f join users u on u.id = f.user_id
               order by f.updated_at desc limit 25`),
  ]);
  const t = totals.rows[0] ?? {};
  const e = engaged.rows[0] ?? {};
  return {
    totals: {
      users: t.users ?? 0, optedIn: t.opted_in ?? 0, admins: t.admins ?? 0,
      first: t.first ? new Date(t.first).toISOString() : null,
      newest: t.newest ? new Date(t.newest).toISOString() : null,
    },
    byProvider: byProvider.rows.map((r) => ({ provider: r.provider, users: r.users })),
    daily: daily.rows.map((r) => ({ day: r.day, signups: r.signups })),
    engaged: { read: e.read ?? 0, bookmarked: e.bookmarked ?? 0, gaveFeedback: e.gave_feedback ?? 0 },
    recent: recent.rows.map((r) => ({
      id: Number(r.id), email: r.email, name: r.name, role: r.role,
      createdAt: new Date(r.created_at).toISOString(),
      lastSeen: new Date(r.last_seen).toISOString(),
      wantsEmail: r.wants_email, lessonsRead: r.lessons_read, bookmarks: r.bookmarks,
    })),
    feedback: feedback.rows.map((r) => ({
      email: r.email, slug: r.slug, helpful: r.helpful, body: r.body,
      updatedAt: new Date(r.updated_at).toISOString(),
    })),
  };
}
