import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell" style={{ paddingTop: "5rem", maxWidth: "48rem" }}>
      <p className="eyebrow">404</p>
      <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.4rem)", margin: "0 0 1rem", maxWidth: "20ch" }}>
        No concept by that name
      </h1>
      <p style={{ color: "var(--muted)", maxWidth: "56ch" }}>
        Concepts that exist but have not been written yet still have pages — this
        slug is not in the graph at all.
      </p>
      <p style={{ marginTop: "2rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <Link className="button" href="/concepts">
          Browse the catalog
        </Link>
        <Link className="button button--ghost" href="/graph">
          See the graph
        </Link>
      </p>
    </div>
  );
}
