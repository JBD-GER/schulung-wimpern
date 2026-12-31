// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  intents: [] as Array<Record<string, unknown>>,
  requireIntent: vi.fn(),
  reconcile: vi.fn(),
  clearCookie: vi.fn(),
  consumeBootstrap: vi.fn(),
  order: {} as Record<string, unknown>,
  courseAccess: null as string | null,
}));

function queryBuilder<T>(result: T) {
  const builder: Record<string, unknown> = {};
  for (const method of ["eq", "in", "order", "limit"])
    builder[method] = () => builder;
  builder.single = async () => result;
  builder.maybeSingle = async () => result;
  return builder;
}

const admin = vi.hoisted(() => ({
  from: vi.fn((table: string) => {
    if (table === "enrollments") {
      const row = { data: null as { status: string } | null, error: null };
      const builder = queryBuilder(row);
      const filter = (column: string, value: string | string[]) => {
        if (column === "status" && state.courseAccess) {
          const statuses = Array.isArray(value) ? value : [value];
          if (statuses.includes(state.courseAccess))
            row.data = { status: state.courseAccess };
        }
        return builder;
      };
      builder.eq = filter;
      builder.in = filter;
      return { select: () => builder };
    }
    if (table !== "orders") {
      throw new Error(`Unexpected table in paid fallback test: ${table}`);
    }
    return {
      select: vi.fn(() =>
        queryBuilder({
          data: {
            id: orderId,
            user_id: userId,
            course_id: "course",
            payment_status: "paid",
            enrollments: [
              { user_id: userId, status: "active", access_type: "purchase" },
            ],
            amount_total: 14900,
            currency: "eur",
            tax_amount: 2379,
            billing_snapshot: { productName: "Schulung Wimpernverlängerung" },
            ...state.order,
          },
          error: null,
        }),
      ),
    };
  }),
  rpc: state.consumeBootstrap,
}));

vi.mock("@/lib/server/auth", () => ({
  getCurrentUser: vi.fn(async () => ({
    id: "20000000-0000-4000-8000-000000000001",
    email: "erika@example.de",
  })),
}));
vi.mock("@/lib/server/auth-sessions", () => ({
  observeAuthSession: vi.fn(),
}));
vi.mock("@/lib/server/checkout-intent", () => ({
  clearCheckoutIntentCookie: state.clearCookie,
  requireCheckoutIntent: state.requireIntent,
}));
vi.mock("@/lib/server/rate-limit", () => ({
  enforceRateLimit: vi.fn(),
}));
vi.mock("@/lib/server/stripe-webhook", () => ({
  reconcileStripeCheckoutSession: state.reconcile,
}));
vi.mock("@/lib/supabase/admin", () => ({ getSupabaseAdmin: () => admin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { POST } from "@/app/api/checkout/intent/complete/route";
import { HttpError } from "@/lib/server/http";

const sessionId = "cs_test_paid_fallback";
const userId = "20000000-0000-4000-8000-000000000001";
const orderId = "50000000-0000-4000-8000-000000000001";

const openIntent = {
  id: "40000000-0000-4000-8000-000000000001",
  stripe_checkout_session_id: sessionId,
  status: "open",
  auth_user_id: null,
  provisioned_order_id: null,
  // Keep this fixture in the non-expired branch the test is meant to cover.
  expires_at: "2099-07-24T12:00:00.000Z",
};

const provisionedIntent = {
  ...openIntent,
  status: "provisioned",
  auth_user_id: userId,
  provisioned_order_id: orderId,
  identity_mode: "existing_authenticated",
  browser_token_hash: "a".repeat(64),
  bootstrap_consumed_at: null,
};

function request(requestedSession = sessionId) {
  return new Request("http://localhost:3000/api/checkout/intent/complete", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      "sec-fetch-site": "same-origin",
    },
    body: JSON.stringify({ sessionId: requestedSession }),
  });
}

describe("bezahlter Checkout ohne rechtzeitigen Webhook", () => {
  beforeEach(() => {
    state.intents = [];
    state.order = {};
    state.courseAccess = null;
    state.requireIntent.mockReset().mockImplementation(async () => {
      const next = state.intents.shift();
      if (!next) throw new Error("No checkout intent state queued.");
      return next;
    });
    state.reconcile.mockReset().mockResolvedValue("paid");
    state.clearCookie.mockReset().mockResolvedValue(undefined);
    state.consumeBootstrap.mockReset().mockResolvedValue({
      data: true,
      error: null,
    });
    admin.from.mockClear();
  });

  it("reconciliert die cookie-gebundene Stripe-Session und liefert danach den aktiven Zugang", async () => {
    state.intents.push(openIntent, provisionedIntent);

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(state.reconcile).toHaveBeenCalledOnce();
    expect(state.reconcile).toHaveBeenCalledWith(sessionId);
    expect(state.consumeBootstrap).toHaveBeenCalledWith(
      "consume_checkout_intent_bootstrap",
      expect.objectContaining({
        target_intent_id: openIntent.id,
        authenticated_user_id: userId,
      }),
    );
    expect(state.clearCookie).toHaveBeenCalledOnce();
    expect(body).toMatchObject({
      status: "active",
      duplicatePayment: false,
      redirectUrl: "/dashboard",
      order: {
        transactionId: orderId,
        amountTotal: 14900,
        currency: "eur",
        taxAmount: 2379,
        conversionValueCents: null,
      },
    });
  });

  it("bietet bei neuen Konten nach der Freischaltung das Festlegen eines Passworts an", async () => {
    state.intents.push({
      ...provisionedIntent,
      identity_mode: "new_account_password",
    });
    const response = await POST(request());
    expect(await response.json()).toMatchObject({
      status: "active",
      redirectUrl: "/dashboard?willkommen=1",
    });
    expect(state.consumeBootstrap).toHaveBeenCalledOnce();
  });

  it("uses the bound paid live order for a net conversion and ignores a duplicate without its own enrollment", async () => {
    const liveSession = "cs_live_discounted";
    const intent = {
      ...provisionedIntent,
      stripe_checkout_session_id: liveSession,
    };
    const linked = {
      user_id: userId,
      status: "active",
      access_type: "purchase",
    };
    state.intents.push(intent, intent);
    state.order = {
      id: orderId,
      user_id: userId,
      payment_source: "stripe",
      payment_status: "paid",
      paid_at: new Date(Date.now() - 60_000).toISOString(),
      refunded_at: null,
      stripe_checkout_session_id: liveSession,
      stripe_payment_intent_id: "pi_paid",
      amount_total: 11920,
      tax_amount: 1903,
      enrollments: [linked],
    };
    const confirmed = await POST(request(liveSession));
    expect(await confirmed.json()).toMatchObject({
      status: "active",
      order: {
        amountTotal: 11920,
        taxAmount: 1903,
        transactionId: orderId,
        conversionValueCents: 10017,
      },
    });
    state.order.enrollments = [];
    state.courseAccess = "completed";
    const duplicate = await POST(request(liveSession));
    expect(await duplicate.json()).toMatchObject({
      status: "active",
      duplicatePayment: true,
      message: expect.stringContaining("Doppelzahlung"),
      order: { conversionValueCents: null },
    });
  });

  it.each([
    { linked: "revoked", course: "active", expected: "revoked" },
    { linked: null, course: "revoked", expected: "revoked" },
    { linked: null, course: null, expected: "pending" },
  ])(
    "meldet für Bestellzugang $linked und Kurszugang $course den Status $expected",
    async ({ linked, course, expected }) => {
      state.intents.push(provisionedIntent, {
        ...provisionedIntent,
        expires_at: "2020-01-01T00:00:00Z",
      });
      state.order.enrollments = linked
        ? [{ user_id: userId, status: linked, access_type: "purchase" }]
        : [];
      state.courseAccess = course;
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await POST(request());
        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body.status).toBe(expected);
        expect(body).not.toHaveProperty("order");
        expect(body).not.toHaveProperty("redirectUrl");
      }
      expect(state.consumeBootstrap).toHaveBeenCalledOnce();
    },
  );

  it("wartet idempotent, wenn der Webhook bereits den Provisionierungs-Lease hält", async () => {
    state.intents.push(openIntent, {
      ...openIntent,
      status: "provisioning",
    });
    state.reconcile.mockRejectedValue(
      new HttpError(
        503,
        "Die bezahlte Kontoerstellung wird bereits verarbeitet.",
        "checkout_provisioning_in_progress",
      ),
    );

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ status: "pending" });
    expect(state.consumeBootstrap).not.toHaveBeenCalled();
    expect(state.clearCookie).not.toHaveBeenCalled();
  });

  it("leitet eine extern abgebrochene offene Zahlung zurück zu den Zahlungsmethoden", async () => {
    state.intents.push(openIntent, openIntent);
    state.reconcile.mockResolvedValue("open");

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      status: "cancelled",
      redirectUrl: "/checkout?payment=cancelled&resume=payment",
    });
    expect(state.consumeBootstrap).not.toHaveBeenCalled();
    expect(state.clearCookie).not.toHaveBeenCalled();
  });
});
