import type { ConceptPreview } from "@/lib/content/store.ts";
import { extractScripts } from "@/lib/content/markup.ts";
import LessonRuntime from "./LessonRuntime.tsx";

/**
 * The lesson is rendered on the server so the prose is in the HTML — this is a
 * content site, and a page whose text only exists inside a JS payload is not
 * readable by search engines, by readers with scripts blocked, or by anything
 * that is not a browser.
 *
 * Simulation code is held back and appended by LessonRuntime after mount. If it
 * shipped inline it would run during the initial parse, write its readouts into
 * the DOM, and leave React hydrating against markup that had already changed.
 */
export default function LessonBody({
  html,
  previews,
}: {
  html: string;
  previews: Record<string, ConceptPreview>;
}) {
  const { html: prose, scripts } = extractScripts(html);

  return (
    <div style={{ position: "relative" }}>
      <div
        className="lesson-body"
        data-lesson-body=""
        dangerouslySetInnerHTML={{ __html: prose }}
      />
      <LessonRuntime previews={previews} scripts={scripts} />
    </div>
  );
}

export function Rungs({ level }: { level: number }) {
  return (
    <span className="rungs" aria-label={`difficulty ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} data-on={n <= level ? 1 : 0} />
      ))}
    </span>
  );
}
