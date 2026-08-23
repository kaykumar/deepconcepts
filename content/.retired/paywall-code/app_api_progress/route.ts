import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth.ts";
import { markRead, unmarkRead } from "@/lib/db.ts";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/signin", request.url), 303);

  const form = await request.formData();
  const slug = String(form.get("slug") ?? "");
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ error: "bad slug" }, { status: 400 });
  }

  if (form.get("action") === "unread") unmarkRead(user.id, slug);
  else markRead(user.id, slug);

  return NextResponse.redirect(new URL(`/c/${slug}`, request.url), 303);
}
