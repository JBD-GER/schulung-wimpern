import { createHash } from "node:crypto";
import type Stripe from "stripe";

import { COURSE_OFFER } from "@/data/offer";

export interface CheckoutTotals {
  status: "ready" | "pending";
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  total: number | null;
  currency: string | null;
  taxBehavior: string | null;
  automaticTaxEnabled: boolean;
  automaticTaxStatus: Stripe.Checkout.Session.AutomaticTax.Status | null;
  conversionId: string | null;
  conversionValueCents: number | null;
}

type SessionAmounts = Pick<
  Stripe.Checkout.Session,
  | "amount_subtotal"
  | "amount_total"
  | "total_details"
  | "currency"
  | "automatic_tax"
  | "livemode"
  | "mode"
  | "metadata"
  | "status"
  | "payment_status"
>;

/** Stripe's final total already includes any promotion. Never discount twice. */
export function netOrderCents(
  total: number | null,
  tax: number | null,
  currency: string | null,
): number | null {
  if (
    total === null ||
    !Number.isSafeInteger(total) ||
    tax === null ||
    !Number.isSafeInteger(tax) ||
    tax < 0 ||
    total <= tax ||
    currency?.toLowerCase() !== COURSE_OFFER.currency
  )
    return null;
  return total - tax;
}

/** A zero without a completed calculation can also mean "tax not configured". */
export function sessionNetCents(session: SessionAmounts): number | null {
  const {
    amount_subtotal: subtotal,
    amount_total: total,
    total_details: details,
    automatic_tax: automatic,
  } = session;
  if (
    session.livemode !== true ||
    session.mode !== "payment" ||
    !details ||
    (details.amount_shipping ?? 0) !== 0 ||
    subtotal === null ||
    !Number.isSafeInteger(subtotal) ||
    !Number.isSafeInteger(details.amount_discount) ||
    details.amount_discount < 0 ||
    details.amount_discount > subtotal ||
    (automatic.enabled && automatic.status !== "complete") ||
    (details.amount_tax === 0 && !automatic.enabled) ||
    details.breakdown?.taxes.some(
      ({ taxability_reason }) =>
        taxability_reason === "not_collecting" ||
        taxability_reason === "not_supported",
    )
  )
    return null;
  const net = netOrderCents(total, details.amount_tax, session.currency);
  const discounted = subtotal - details.amount_discount;
  // The catalog price can include tax or be tax-exclusive.
  return discounted === total || discounted === net ? net : null;
}

/**
 * Keeps every amount in Stripe's minor currency unit. A `pending` result must
 * never be presented as a final price or used to enable the payment CTA.
 */
export function getCheckoutTotals(
  session: SessionAmounts,
  taxBehavior: string | null,
): CheckoutTotals {
  const subtotal = session.amount_subtotal;
  const discount = session.total_details?.amount_discount ?? null;
  const tax = session.total_details?.amount_tax ?? null;
  const total = session.amount_total;
  const currency = session.currency?.toLowerCase() ?? null;
  const automaticTaxStatus = session.automatic_tax.status;
  const automaticTaxReady =
    !session.automatic_tax.enabled || automaticTaxStatus === "complete";
  // Both checkout routes verify the binding to this server-owned ID. A new
  // Stripe Session created to apply a code is still the same checkout.
  const checkoutId =
    session.metadata?.checkout_intent_id ?? session.metadata?.order_id;
  const conversionValueCents =
    checkoutId &&
    session.status === "open" &&
    session.payment_status === "unpaid"
      ? sessionNetCents(session)
      : null;

  return {
    status:
      subtotal !== null &&
      discount !== null &&
      tax !== null &&
      total !== null &&
      currency !== null &&
      automaticTaxReady
        ? "ready"
        : "pending",
    subtotal,
    discount,
    tax,
    total,
    currency,
    taxBehavior,
    automaticTaxEnabled: session.automatic_tax.enabled,
    automaticTaxStatus,
    conversionId:
      conversionValueCents !== null && checkoutId
        ? `start_${createHash("sha256")
            .update("checkout-start:" + checkoutId)
            .digest("hex")
            .slice(0, 32)}`
        : null,
    conversionValueCents,
  };
}
