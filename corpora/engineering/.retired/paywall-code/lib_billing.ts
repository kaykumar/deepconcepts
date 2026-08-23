/**
 * Stripe subscriptions, called over the REST API with fetch so there is no SDK
 * to keep in step with the site.
 *
 * Stripe is optional. With no STRIPE_SECRET_KEY the site runs in local billing
 * mode: /account exposes a clearly-labelled switch that grants pro access so
 * the gating can be exercised without keys. That switch refuses to load in
 * production.
 */

import { recordBillingEvent, setMembership, findUserByCustomerId } from "./db.ts";
import { createHmac, timingSafeEqual } from "node:crypto";

const KEY = process.env.STRIPE_SECRET_KEY;
const PRICE = process.env.STRIPE_PRICE_ID;
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;
const API = "https://api.stripe.com/v1";

export function stripeConfigured(): boolean {
  return Boolean(KEY && PRICE);
}

export function localBillingAllowed(): boolean {
  return !stripeConfigured() && process.env.NODE_ENV !== "production";
}

async function stripe(path: string, body?: Record<string, string>): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body ? new URLSearchParams(body).toString() : undefined,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Stripe ${path} failed: ${json?.error?.message ?? res.status}`);
  }
  return json;
}

export async function createCheckoutSession(opts: {
  userId: string;
  email: string;
  customerId: string | null;
  origin: string;
  returnTo: string;
}): Promise<string> {
  const params: Record<string, string> = {
    mode: "subscription",
    "line_items[0][price]": PRICE!,
    "line_items[0][quantity]": "1",
    success_url: `${opts.origin}${opts.returnTo}?upgraded=1`,
    cancel_url: `${opts.origin}${opts.returnTo}`,
    client_reference_id: opts.userId,
    "metadata[user_id]": opts.userId,
    "subscription_data[metadata][user_id]": opts.userId,
    allow_promotion_codes: "true",
  };
  if (opts.customerId) params.customer = opts.customerId;
  else params.customer_email = opts.email;

  const session = await stripe("/checkout/sessions", params);
  return session.url as string;
}

/** Stripe-hosted page for changing card, invoices, and cancelling. */
export async function createPortalSession(customerId: string, origin: string): Promise<string> {
  const session = await stripe("/billing_portal/sessions", {
    customer: customerId,
    return_url: `${origin}/account`,
  });
  return session.url as string;
}

// --- webhook ----------------------------------------------------------------

/** Constant-time check of Stripe's `t=...,v1=...` signature header. */
export function verifyWebhook(payload: string, header: string | null): boolean {
  if (!WEBHOOK_SECRET || !header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => kv.split("=") as [string, string]),
  );
  if (!parts.t || !parts.v1) return false;
  // Reject anything older than five minutes to blunt replay.
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
  const expected = createHmac("sha256", WEBHOOK_SECRET)
    .update(`${parts.t}.${payload}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Applies a subscription lifecycle event. Every path resolves the user from
 * metadata first and the customer id second, so a subscription created outside
 * checkout still lands on the right account.
 */
export async function applyWebhookEvent(event: any): Promise<void> {
  if (!recordBillingEvent(event.id, event.type)) return; // already handled

  const object = event.data?.object ?? {};
  const userId: string | undefined =
    object.metadata?.user_id ??
    object.client_reference_id ??
    (object.customer ? findUserByCustomerId(object.customer)?.id : undefined);

  switch (event.type) {
    case "checkout.session.completed": {
      if (!userId) return;
      const sub = object.subscription
        ? await stripe(`/subscriptions/${object.subscription}`)
        : null;
      setMembership(userId, {
        tier: "pro",
        customerId: object.customer ?? null,
        subscriptionId: object.subscription ?? null,
        periodEnd: sub?.current_period_end ?? null,
      });
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      if (!userId) return;
      const active = ["active", "trialing", "past_due"].includes(object.status);
      setMembership(userId, {
        tier: active ? "pro" : "free",
        customerId: object.customer ?? null,
        subscriptionId: object.id ?? null,
        periodEnd: object.current_period_end ?? null,
      });
      return;
    }
    case "customer.subscription.deleted": {
      if (!userId) return;
      // Keep access until the paid period actually ends.
      setMembership(userId, {
        tier: "pro",
        periodEnd: object.current_period_end ?? Math.floor(Date.now() / 1000),
      });
      return;
    }
    default:
      return;
  }
}

export const PRICE_LABEL = process.env.NEXT_PUBLIC_PRICE_LABEL ?? "$12 / month";
