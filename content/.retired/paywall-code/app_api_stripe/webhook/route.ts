import { NextResponse } from "next/server";
import { applyWebhookEvent, verifyWebhook } from "@/lib/billing.ts";

/**
 * Subscription state changes arrive here, not from the browser redirect — a
 * reader who closes the tab after paying still gets access.
 */
export async function POST(request: Request) {
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!verifyWebhook(payload, signature)) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  try {
    await applyWebhookEvent(JSON.parse(payload));
  } catch (e) {
    // Return 500 so Stripe retries rather than dropping the event.
    console.error("webhook failed", e);
    return NextResponse.json({ error: "handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
