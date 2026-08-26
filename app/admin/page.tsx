import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authEnabled, currentUserId } from "@/lib/auth.ts";
import { adminStats, isAdmin, type AdminStats } from "@/lib/db.ts";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

// Signups change between requests and the numbers are the whole point.
export const dynamic = "force-dynamic";

const dt = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";
const day = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { dateStyle: "medium" }) : "—";

function Stat({ n, label }: { n: number | string; label: string }) {
  return (
    <div className="dc-readout">
      <b>{n}</b>
      <span>{label}</span>
    </div>
  );
}

/**
 * Signups per day for the last 30 days. Bars are scaled to the busiest day,
 * and a day with no signups still gets a labelled zero-height slot, because
 * a fortnight of silence is a finding rather than a gap in the data.
 */
function Daily({ daily }: { daily: AdminStats["daily"] }) {
  const peak = Math.max(1, ...daily.map((d) => d.signups));
  const total = daily.reduce((a, d) => a + d.signups, 0);
  return (
    <section style={{ marginTop: "2.5rem" }}>
      <p className="eyebrow">Signups, last 30 days</p>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        {total} in the window · busiest day {peak}
      </p>
      <div
        role="img"
        aria-label={
          total === 0
            ? "No signups in the last 30 days."
            : `${total} ${total === 1 ? "signup" : "signups"} over 30 days, busiest day ${peak}.`
        }
        style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120, marginTop: "0.75rem" }}
      >
        {daily.map((d) => (
          <div
            key={d.day}
            title={`${d.day}: ${d.signups}`}
            style={{
              flex: 1,
              height: `${Math.max(2, (d.signups / peak) * 100)}%`,
              background: d.signups ? "var(--calm)" : "var(--rule)",
              borderRadius: 2,
            }}
          />
        ))}
      </div>
    </section>
  );
}

export default async function AdminPage() {
  // 404, not 401: a page whose existence is not advertised should not confirm
  // itself to someone guessing the URL. Signed-out readers see exactly what a
  // signed-in non-admin sees, which is nothing.
  if (!authEnabled) notFound();
  const uid = await currentUserId();
  if (!uid || !(await isAdmin(uid))) notFound();

  const s = await adminStats();

  return (
    <div className="shell" style={{ paddingTop: "3.5rem", paddingBottom: "4rem" }}>
      <p className="eyebrow">Admin</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", margin: "0 0 0.5rem" }}>Who has signed up</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        {s.totals.users === 0
          ? "Nobody has signed up yet."
          : `First on ${day(s.totals.first)} · most recent ${dt(s.totals.newest)}`}
      </p>

      <div className="dc-readouts" style={{ marginTop: "1.5rem" }}>
        <Stat n={s.totals.users} label={s.totals.users === 1 ? "account" : "accounts"} />
        <Stat n={s.totals.optedIn} label="want email" />
        <Stat n={s.engaged.read} label="have read a lesson" />
        <Stat n={s.engaged.bookmarked} label="have bookmarked" />
        <Stat n={s.engaged.gaveFeedback} label="left feedback" />
        <Stat n={s.totals.admins} label={s.totals.admins === 1 ? "admin" : "admins"} />
      </div>

      {s.byProvider.length > 0 && (
        <p style={{ color: "var(--muted)", marginTop: "1rem" }}>
          Signed in with{" "}
          {s.byProvider.map((p, i) => (
            <span key={p.provider}>
              {i > 0 && " · "}
              <b>{p.provider}</b> {p.users}
            </span>
          ))}
        </p>
      )}

      <Daily daily={s.daily} />

      <section style={{ marginTop: "2.5rem" }}>
        <p className="eyebrow">Accounts</p>
        {s.recent.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>
            No accounts yet. The sign-in button appears only when auth is configured, so if you
            expected rows here, check that AUTH_SECRET and a provider are set on the service.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: "0.9rem" }}>
              <thead>
                <tr style={{ textAlign: "left", borderBottom: "1px solid var(--rule)" }}>
                  {["Email", "Name", "Joined", "Last seen", "Read", "Saved", "Email?", "Role"].map((h) => (
                    <th key={h} style={{ padding: "0.5rem 0.75rem 0.5rem 0", whiteSpace: "nowrap" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.recent.map((u) => (
                  <tr key={u.id} style={{ borderBottom: "1px solid var(--rule)" }}>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0" }}>{u.email}</td>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0" }}>{u.name ?? "—"}</td>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0", whiteSpace: "nowrap" }}>{dt(u.createdAt)}</td>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0", whiteSpace: "nowrap" }}>{dt(u.lastSeen)}</td>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0" }}>{u.lessonsRead}</td>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0" }}>{u.bookmarks}</td>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0" }}>{u.wantsEmail ? "yes" : "—"}</td>
                    <td style={{ padding: "0.5rem 0.75rem 0.5rem 0" }}>{u.role === "admin" ? "admin" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section style={{ marginTop: "2.5rem" }}>
        <p className="eyebrow">Feedback</p>
        {s.feedback.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>Nothing submitted yet.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {s.feedback.map((f) => (
              <li
                key={`${f.email}:${f.slug}`}
                style={{ borderBottom: "1px solid var(--rule)", padding: "0.75rem 0" }}
              >
                <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.85rem" }}>
                  {f.helpful === true ? "helpful" : f.helpful === false ? "not helpful" : "no verdict"} ·{" "}
                  <b>{f.slug}</b> · {f.email} · {dt(f.updatedAt)}
                </p>
                {f.body && <p style={{ margin: "0.35rem 0 0" }}>{f.body}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
