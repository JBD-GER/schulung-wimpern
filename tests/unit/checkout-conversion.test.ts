// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ retrieve: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/stripe", () => ({
  getStripe: () => ({ checkout: { sessions: { retrieve: mocks.retrieve } } }),
}));
vi.mock("@/lib/server/auth", () => ({
  requireUser: async () => ({ id: "user" }),
}));
vi.mock("@/lib/server/rate-limit", () => ({ enforceRateLimit: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  getSupabaseAdmin: () => ({ from: mocks.from }),
}));

import { GET } from "@/app/api/checkout/status/route";
import { paidConversionValueCents } from "@/lib/server/checkout-conversion";

const order = {
  id: "order",
  user_id: "user",
  course_id: "course",
  payment_status: "paid",
  payment_source: "stripe",
  paid_at: new Date(Date.now() - 60_000).toISOString(),
  refunded_at: null,
  stripe_checkout_session_id: "cs_live_confirmed",
  stripe_payment_intent_id: "pi_confirmed",
  currency: "eur",
  amount_total: 11920,
  tax_amount: 1903,
};
const enrollment = {
  user_id: "user",
  status: "completed",
  access_type: "purchase",
};
const taxExemptSession = {
  id: "cs_live_confirmed",
  status: "complete",
  mode: "payment",
  payment_status: "paid",
  payment_intent: "pi_confirmed",
  livemode: true,
  currency: "eur",
  amount_subtotal: 14900,
  amount_total: 11920,
  automatic_tax: { enabled: true, status: "complete" },
  total_details: {
    amount_tax: 0,
    amount_discount: 2980,
    amount_shipping: 0,
    breakdown: { taxes: [{ taxability_reason: "reverse_charge" }] },
  },
};

beforeEach(() => {
  mocks.retrieve.mockReset();
  mocks.from.mockReset();
});

describe("Bestätigte Kaufwerte", () => {
  it("takes the paid amount after discounts and removes the actual tax once", async () => {
    expect(await paidConversionValueCents(order, enrollment)).toBe(10017);
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });
  it("omits untrusted amounts, sandbox and non-purchase statuses", async () => {
    for (const change of [
      { payment_status: "processing" },
      { payment_status: "refunded" },
      { payment_status: "disputed" },
      { paid_at: null },
      { paid_at: "invalid" },
      { paid_at: new Date(Date.now() - 49 * 3_600_000).toISOString() },
      { paid_at: new Date(Date.now() + 3_600_000).toISOString() },
      { refunded_at: "2026-07-21T12:00:00Z" },
      { payment_source: "manual" },
      { payment_source: "legacy" },
      { stripe_checkout_session_id: "cs_test_not_live" },
      { stripe_checkout_session_id: null },
      { stripe_payment_intent_id: null },
      { amount_total: 1 },
      { amount_total: NaN },
      { amount_total: 0 },
      { tax_amount: null },
      { tax_amount: -1 },
      { tax_amount: 1.9 },
      { currency: "jpy" },
    ])
      expect(
        await paidConversionValueCents({ ...order, ...change }, enrollment),
      ).toBeNull();
    for (const link of [
      null,
      { ...enrollment, status: "revoked" },
      { ...enrollment, user_id: "other" },
      { ...enrollment, access_type: "manual" },
    ]) {
      expect(await paidConversionValueCents(order, link)).toBeNull();
    }
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });
  it("accepts a tax-free payment only when the matching live Stripe session confirms it", async () => {
    const exempt = { ...order, tax_amount: 0 };
    mocks.retrieve.mockResolvedValueOnce(taxExemptSession);
    expect(await paidConversionValueCents(exempt, enrollment)).toBe(11920);
    for (const change of [
      { livemode: false },
      { status: "open" },
      { payment_status: "unpaid" },
      { payment_intent: "pi_other" },
      { amount_total: 14900 },
      { total_details: null },
      { automatic_tax: { enabled: false, status: null } },
      { automatic_tax: { enabled: true, status: "failed" } },
      {
        total_details: {
          ...taxExemptSession.total_details,
          breakdown: { taxes: [{ taxability_reason: "not_collecting" }] },
        },
      },
    ]) {
      mocks.retrieve.mockResolvedValueOnce({ ...taxExemptSession, ...change });
      expect(await paidConversionValueCents(exempt, enrollment)).toBeNull();
    }
    mocks.retrieve.mockRejectedValueOnce(new Error("Stripe unavailable"));
    expect(await paidConversionValueCents(exempt, enrollment)).toBeNull();
  });
});

function query(data: unknown) {
  return {
    select() {
      return this;
    },
    eq() {
      return this;
    },
    in() {
      return this;
    },
    order() {
      return this;
    },
    limit() {
      return this;
    },
    maybeSingle: async () => ({ data, error: null }),
  };
}
async function status(
  order: object,
  linked: unknown,
  ...courseAccess: unknown[]
) {
  mocks.from.mockReturnValueOnce(
    query({ ...order, enrollments: linked ? [linked] : [] }),
  );
  for (const row of courseAccess) mocks.from.mockReturnValueOnce(query(row));
  const response = await GET(
    new Request(
      "http://localhost:3000/api/checkout/status?session_id=cs_live_confirmed",
    ),
  );
  expect(response.status).toBe(200);
  return response.json();
}
describe("Authenticated fallback", () => {
  it("returns the same stored net amount and never tracks a duplicate", async () => {
    expect(await status(order, enrollment)).toMatchObject({
      status: "active",
      duplicatePayment: false,
      order: {
        transactionId: "order",
        amountTotal: 11920,
        conversionValueCents: 10017,
      },
    });
    expect(await status(order, null, enrollment)).toMatchObject({
      status: "active",
      duplicatePayment: true,
      order: { conversionValueCents: null },
    });
  });
  it("does not report missing or revoked access as active", async () => {
    const revoked = { ...enrollment, status: "revoked" };
    expect(await status(order, revoked)).toMatchObject({ status: "revoked" });
    expect(await status(order, null, null, revoked)).toMatchObject({
      status: "revoked",
    });
    expect(await status(order, null, null, null)).toMatchObject({
      status: "pending",
      message: expect.stringContaining("keine weitere Zahlung"),
    });
  });
  it("does not mistake an existing enrollment for a confirmed payment", async () => {
    expect(
      await status({ ...order, payment_status: "pending" }, enrollment),
    ).toEqual({ status: "pending" });
    expect(
      await status({ ...order, payment_status: "refunded" }, enrollment),
    ).toEqual({ status: "failed" });
  });
});
