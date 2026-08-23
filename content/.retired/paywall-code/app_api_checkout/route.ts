import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth.ts";
import { createCheckoutSession, stripeConfigured } from "@/lib/billing.ts";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/signin?next=/account", request.url), 303);
  if (!stripeConfigured()) {
    return NextResponse.redirect(
      new URL("/account?error=Payments+are+not+configured.", request.url),
      303,
    );
  }

  const origin = new URL(request.url).origin;
  try {
    const url = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      customerId: user.stripe_customer_id,
      origin,
      returnTo: "/account",
    });
    return NextResponse.redirect(url, 303);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Checkout failed.";
    return NextResponse.redirect(
      new URL(`/account?error=${encodeURIComponent(message)}`, request.url),
      303,
    );
  }
}
