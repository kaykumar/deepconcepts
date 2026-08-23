import Link from "next/link";
import type { ConceptIndexEntry } from "@/lib/content/store.ts";
import { Rungs } from "./LessonBody.tsx";

export default function ConceptCard({ concept }: { concept: ConceptIndexEntry }) {
  const written = concept.hasLesson && concept.status === "published";
  return (
    <Link
      href={`/c/${concept.slug}`}
      className={`card${written ? "" : " card--stub"}`}
    >
      <h3>{concept.title}</h3>
      <p className="card-summary">
        {written
          ? concept.misconception || concept.summary
          : concept.demand > 0
            ? `Referenced by ${concept.demand} published ${
                concept.demand === 1 ? "lesson" : "lessons"
              }. Not written yet.`
            : "Queued. Not written yet."}
      </p>
      <div className="card-meta">
        <span>{concept.technology}</span>
        <Rungs level={concept.difficulty} />
        {written ? (
          <span>{concept.readMinutes} min</span>
        ) : (
          <span style={{ color: "var(--hot)" }}>queued</span>
        )}
      </div>
    </Link>
  );
}
