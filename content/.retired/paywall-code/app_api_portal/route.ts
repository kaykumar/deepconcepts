import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth.ts";
import { createPortalSession, stripeConfigured } from "@/lib/billing.ts";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user?.stripe_customer_id || !stripeConfigured()) {
    return NextResponse.redirect(new URL("/account", request.url), 303);
  }
  const origin = new URL(request.url).origin;
  try {
    const url = await createPortalSession(user.stripe_customer_id, origin);
    return NextResponse.redirect(url, 303);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not open billing.";
    return NextResponse.redirect(
      new URL(`/account?error=${encodeURIComponent(message)}`, request.url),
      303,
    );
  }
}
