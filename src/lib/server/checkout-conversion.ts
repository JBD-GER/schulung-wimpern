import "server-only";

import { netOrderCents, sessionNetCents } from "./checkout-totals";
import { getStripe } from "./stripe";

// Match the checkout handoff window. Reopening historical receipts must not
// generate a new purchase, even after clearing site data or replacing Ads tags.
const CHECKOUT_HANDOFF_MS = 48 * 60 * 60 * 1_000;

type Order = {
  id: string;
  user_id: string;
  payment_source: string;
  payment_status: string;
  paid_at: string | null;
  refunded_at: string | null;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  amount_total: number | null;
  tax_amount: number | null;
  currency: string | null;
};

type Enrollment = {
  user_id: string;
  status: string;
  access_type: string;
};

/** Call only with an enrollment bound to this exact order, never a fallback
 * course enrollment from an earlier purchase. */
export async function paidConversionValueCents(
  order: Order,
  enrollment: Enrollment | null | undefined,
): Promise<number | null> {
  const sessionId = order.stripe_checkout_session_id;
  const age = Date.now() - Date.parse(order.paid_at ?? "");
  if (
    order.payment_status !== "paid" ||
    order.payment_source !== "stripe" ||
    !Number.isFinite(age) ||
    age < -60_000 ||
    age > CHECKOUT_HANDOFF_MS ||
    order.refunded_at !== null ||
    !sessionId ||
    !/^cs_live_[a-zA-Z0-9_]+$/.test(sessionId) ||
    !order.stripe_payment_intent_id?.startsWith("pi_") ||
    !enrollment ||
    enrollment.user_id !== order.user_id ||
    enrollment.access_type !== "purchase" ||
    !["active", "completed"].includes(enrollment.status)
  )
    return null;

  // The webhook and reconciliation persist the captured, discounted total.
  const net = netOrderCents(
    order.amount_total,
    order.tax_amount,
    order.currency,
  );
  if (net === null || order.tax_amount !== 0) return net;

  // Historic fulfillment stores a missing tax breakdown as zero. Only send a
  // zero-tax sale if Stripe independently confirms the matching calculation.
  // A reporting lookup must never block access or fail the receipt.
  try {
    const session = await getStripe().checkout.sessions.retrieve(
      sessionId,
      { expand: ["total_details.breakdown"] },
      { timeout: 2000, maxNetworkRetries: 0 },
    );
    const paymentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id;
    if (
      session.id !== sessionId ||
      session.status !== "complete" ||
      session.payment_status !== "paid" ||
      paymentId !== order.stripe_payment_intent_id ||
      session.amount_total !== order.amount_total ||
      session.total_details?.amount_tax !== 0 ||
      sessionNetCents(session) !== net
    )
      return null;
    return net;
  } catch {
    return null;
  }
}
