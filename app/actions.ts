"use server";

/**
 * Reader-account mutations. Each one re-checks the session server-side; the
 * forms that call them are only rendered for signed-in readers, but a form is
 * just an HTTP request and cannot be trusted to prove that.
 */

import { revalidatePath } from "next/cache";
import { currentUserId, isProvider, signIn, signOut } from "@/lib/auth.ts";
import {
  addBookmark,
  markRead,
  removeBookmark,
  setWantsEmail,
  unmarkRead,
  upsertFeedback,
} from "@/lib/db.ts";

const SLUG = /^[a-z0-9-]+$/;

function slugOf(form: FormData): string | null {
  const s = String(form.get("slug") ?? "");
  return SLUG.test(s) ? s : null;
}

export async function signInWith(form: FormData) {
  const provider = form.get("provider");
  if (!isProvider(provider)) return;
  const back = String(form.get("back") ?? "/");
  await signIn(provider, { redirectTo: back.startsWith("/") ? back : "/" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

export async function toggleRead(form: FormData) {
  const uid = await currentUserId();
  const slug = slugOf(form);
  if (!uid || !slug) return;
  if (form.get("state") === "read") await unmarkRead(uid, slug);
  else await markRead(uid, slug);
  revalidatePath(`/c/${slug}`);
  revalidatePath("/graph");
  revalidatePath("/me");
}

export async function toggleBookmark(form: FormData) {
  const uid = await currentUserId();
  const slug = slugOf(form);
  if (!uid || !slug) return;
  if (form.get("state") === "saved") await removeBookmark(uid, slug);
  else await addBookmark(uid, slug);
  revalidatePath(`/c/${slug}`);
  revalidatePath("/me");
}

export async function setEmailOptIn(form: FormData) {
  const uid = await currentUserId();
  if (!uid) return;
  await setWantsEmail(uid, form.get("wants") === "1");
  revalidatePath("/me");
}

export async function submitFeedback(form: FormData) {
  const uid = await currentUserId();
  const slug = slugOf(form);
  if (!uid || !slug) return;
  const h = form.get("helpful");
  const helpful = h === "yes" ? true : h === "no" ? false : null;
  const body = String(form.get("body") ?? "").trim().slice(0, 4000);
  if (helpful === null && body === "") return;
  await upsertFeedback(uid, slug, { helpful, body });
  revalidatePath(`/c/${slug}`);
}
