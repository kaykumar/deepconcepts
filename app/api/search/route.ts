import { NextResponse } from "next/server";
import { searchCorpus } from "@/lib/content/store.ts";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) return NextResponse.json({ hits: [] });

  const hits = searchCorpus(q, 8).map((h) => ({
    slug: h.doc.slug,
    title: h.doc.title,
    technology: h.doc.technology,
    misconception: h.doc.misconception,
    summary: h.doc.summary,
    difficulty: h.doc.difficulty,
    readMinutes: h.doc.readMinutes,
    hasLesson: h.doc.hasLesson,
    expanded: h.expanded,
  }));

  return NextResponse.json({ hits });
}
