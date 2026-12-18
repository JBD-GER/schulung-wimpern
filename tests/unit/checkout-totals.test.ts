// @vitest-environment node
import type Stripe from "stripe";
import { describe, expect, it } from "vitest";

import { getCheckoutTotals } from "@/lib/server/checkout-totals";

function stripeTotals(
  overrides: Partial<
    Pick<
      Stripe.Checkout.Session,
      | "amount_subtotal"
      | "amount_total"
      | "total_details"
      | "currency"
      | "automatic_tax"
      | "metadata"
      | "status"
      | "payment_status"
      | "mode"
      | "livemode"
    >
  > = {},
) {
  return {
    metadata: { checkout_intent_id: "intent-a" },
    status: "open" as const,
    payment_status: "unpaid" as const,
    mode: "payment" as const,
    livemode: true,
    amount_subtotal: 34900,
    amount_total: 41531,
    currency: "EUR",
    total_details: {
      amount_discount: 0,
      amount_shipping: 0,
      amount_tax: 6631,
    },
    automatic_tax: {
      enabled: true,
      liability: null,
      provider: null,
      status: "complete" as const,
    },
    ...overrides,
  };
}

describe("Stripe-authoritative checkout totals", () => {
  it("returns final minor-unit amounts only after automatic tax is complete", () => {
    expect(getCheckoutTotals(stripeTotals(), "exclusive")).toEqual({
      status: "ready",
      subtotal: 34900,
      discount: 0,
      tax: 6631,
      total: 41531,
      currency: "eur",
      taxBehavior: "exclusive",
      conversionId: expect.stringMatching(/^start_[a-f0-9]{32}$/),
      conversionValueCents: 34900,
      automaticTaxEnabled: true,
      automaticTaxStatus: "complete",
    });
  });

  it("keeps otherwise populated amounts pending while Stripe needs location input", () => {
    const totals = getCheckoutTotals(
      stripeTotals({
        automatic_tax: {
          enabled: true,
          liability: null,
          provider: null,
          status: "requires_location_inputs",
        },
      }),
      "exclusive",
    );

    expect(totals.status).toBe("pending");
    expect(totals.conversionValueCents).toBeNull();
    expect(totals.conversionId).toBeNull();
    expect(totals.automaticTaxStatus).toBe("requires_location_inputs");
  });

  it("preserves nulls instead of manufacturing a zero or catalog total", () => {
    const totals = getCheckoutTotals(
      stripeTotals({
        amount_total: null,
        total_details: null,
        currency: null,
      }),
      null,
    );

    expect(totals).toMatchObject({
      status: "pending",
      discount: null,
      tax: null,
      total: null,
      currency: null,
    });
  });

  it("accepts Stripe's explicit zero tax when automatic tax is disabled", () => {
    const totals = getCheckoutTotals(
      stripeTotals({
        amount_total: 34900,
        total_details: {
          amount_discount: 0,
          amount_shipping: 0,
          amount_tax: 0,
        },
        automatic_tax: {
          enabled: false,
          liability: null,
          provider: null,
          status: null,
        },
      }),
      "inclusive",
    );

    expect(totals).toMatchObject({
      status: "ready",
      tax: 0,
      total: 34900,
      conversionValueCents: null,
      conversionId: null,
    });
  });

  it("returns Stripe's discount and recalculated inclusive tax without local arithmetic", () => {
    const totals = getCheckoutTotals(
      stripeTotals({
        amount_subtotal: 14900,
        amount_total: 11920,
        total_details: {
          amount_discount: 2980,
          amount_shipping: 0,
          amount_tax: 1903,
        },
      }),
      "inclusive",
    );

    expect(totals).toMatchObject({
      status: "ready",
      subtotal: 14900,
      discount: 2980,
      tax: 1903,
      total: 11920,
      currency: "eur",
      conversionValueCents: 10017,
    });
  });

  it("uses the same opaque start ID after a promotion replaces the Stripe session", () => {
    const first = getCheckoutTotals(stripeTotals(), "exclusive");
    const promoted = getCheckoutTotals(
      stripeTotals({
        amount_total: 35700,
        total_details: {
          amount_discount: 4900,
          amount_tax: 5700,
          amount_shipping: 0,
        },
      }),
      "exclusive",
    );
    const other = getCheckoutTotals(
      stripeTotals({ metadata: { checkout_intent_id: "intent-b" } }),
      "exclusive",
    );
    expect(promoted.conversionId).toEqual(first.conversionId);
    expect(promoted.conversionValueCents).toBe(30000);
    expect(other.conversionId).not.toEqual(first.conversionId);
  });

  it("does not export sandbox, expired, paid or unbound checkout starts", () => {
    for (const raw of [
      stripeTotals({ livemode: false }),
      stripeTotals({ status: "expired" }),
      stripeTotals({ payment_status: "paid" }),
      stripeTotals({ metadata: null }),
      stripeTotals({ currency: "jpy" }),
      stripeTotals({ total_details: null }),
      stripeTotals({ amount_total: 1 }),
    ]) {
      expect(getCheckoutTotals(raw, "exclusive")).toMatchObject({
        conversionValueCents: null,
        conversionId: null,
      });
    }
  });

  it("keeps totals pending when Stripe has not supplied the discount breakdown", () => {
    const totals = getCheckoutTotals(
      stripeTotals({ total_details: null }),
      "inclusive",
    );

    expect(totals).toMatchObject({
      status: "pending",
      discount: null,
      tax: null,
    });
  });
});
