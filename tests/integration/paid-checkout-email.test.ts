// @vitest-environment node
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createCheckoutContractSnapshot } from "@/data/checkout-legal";
import { reconcileStripeCheckoutSession } from "@/lib/server/stripe-webhook";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  retrieve: vi.fn(),
  send: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ getSupabaseAdmin: mocks.admin }));
vi.mock("@/lib/server/stripe", () => ({
  getStripe: () => ({ checkout: { sessions: { retrieve: mocks.retrieve } } }),
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: mocks.send };
  },
}));

const bcc = "info@schulung-wimpernverlaengerung.de";
const buyer = "erika@example.org";
const orderId = "40000000-0000-4000-8000-000000000001";
const userId = "20000000-0000-4000-8000-000000000001";
const eventKey = `enrollment-activated:${orderId}`;
const paidAt = "2026-12-20T12:00:00.000Z";
const contract = createCheckoutContractSnapshot({
  acceptedAt: "2026-12-20T11:59:00.000Z",
  siteUrl: "https://example.org",
  termsVersion: "checkout-2026-12-18",
  legalTextHash: `sha256-${"a".repeat(64)}`,
  provider: {
    companyName: "Testakademie",
    representative: "Lea Beispiel",
    street: "Kursweg 1",
    postalCity: "10115 Berlin",
    country: "Deutschland",
    email: "kontakt@example.org",
    phone: "+49 30 123456",
    vatId: null,
    widStatus: "not_assigned",
    widId: null,
    registerStatus: "not_registered",
    registerCourt: null,
    registerNumber: null,
    disputeStatement:
      "Wir nehmen nicht an einem Streitbeilegungsverfahren teil.",
  },
});

function checkout(sessionId: string, paymentStatus = "paid", email = buyer) {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", contract.siteUrl);
  vi.stubEnv("NEXT_PUBLIC_LEGAL_EMAIL", contract.provider.email);
  vi.stubEnv("EMAIL_PROVIDER_API_KEY", "test-key");
  vi.stubEnv("EMAIL_FROM", "Testakademie <mail@example.org>");
  vi.stubEnv("SUPPORT_EMAIL", "support@example.org");
  mocks.send.mockResolvedValue({ data: { id: "message" } });

  const metadata = {
    checkout_intent_id: orderId,
    course_id: "30000000-0000-4000-8000-000000000001",
    course_version: "v1",
    price_id: "price_test",
    billing_fingerprint: "b".repeat(64),
    legal_text_hash: contract.legalTextHash,
    terms_version: contract.termsVersion,
  };
  const price = { id: metadata.price_id, currency: "eur", unit_amount: 11900 };
  const address = {
    line1: "Hauptstraße 12",
    postal_code: "10115",
    city: "Berlin",
    country: "DE",
  };
  const customer = {
    id: "cus_test",
    name: "Erika Muster",
    email,
    address,
  };
  mocks.retrieve.mockResolvedValue({
    id: sessionId,
    client_reference_id: orderId,
    metadata,
    customer,
    mode: "payment",
    status: "complete",
    payment_status: paymentStatus,
    currency: price.currency,
    amount_subtotal: price.unit_amount,
    amount_total: price.unit_amount,
    total_details: { amount_discount: 0, amount_tax: 1900 },
    line_items: { data: [{ quantity: 1, price }] },
    payment_intent: {
      id: "pi_test",
      status: paymentStatus === "paid" ? "succeeded" : "processing",
      customer: customer.id,
      amount: price.unit_amount,
      currency: price.currency,
      metadata,
    },
  });

  const intent = {
    id: orderId,
    status: "open",
    email,
    first_name: "Erika",
    auth_user_id: userId,
    identity_mode: "existing_authenticated",
    identity_authorized_at: contract.acceptedAt,
    course_id: metadata.course_id,
    course_version: metadata.course_version,
    stripe_price_id: price.id,
    stripe_checkout_session_id: sessionId,
    stripe_customer_id: customer.id,
    amount_total: null,
    billing_fingerprint: metadata.billing_fingerprint,
    billing_snapshot: {
      billingFingerprint: metadata.billing_fingerprint,
      productName: "Wimpernverlängerung",
      paymentMethodLabel: "Zahlung über Stripe",
      invoiceName: customer.name,
      billingAddress: {
        street: address.line1,
        postalCode: address.postal_code,
        city: address.city,
        country: address.country,
      },
    },
    consent_snapshot: {
      contract,
      termsAccepted: true,
      earlyAccessAccepted: true,
      legalTextHash: contract.legalTextHash,
      termsVersion: contract.termsVersion,
    },
    contract_confirmation_text: null,
    contract_confirmation_sha256: null,
  };
  const order = {
    id: orderId,
    user_id: userId,
    stripe_checkout_session_id: sessionId,
    payment_source: "stripe",
    payment_status: "paid",
  };
  const delivery = { status: "failed" };

  // Model only the state transitions owned by the database. The application
  // validates Stripe, builds the contract and calls the real delivery code.
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    switch (name) {
      case "record_paid_checkout_intent":
        if (intent.status === "open")
          Object.assign(intent, {
            status: "paid",
            paid_at: paidAt,
            amount_total: args.total_amount,
            currency: args.currency_code,
            tax_amount: args.total_tax,
            stripe_payment_intent_id: args.payment_intent_id,
          });
        return { data: orderId };
      case "claim_checkout_intent_provisioning":
        if (intent.status !== "paid") return { data: false };
        intent.status = "provisioning";
        return { data: true };
      case "bind_checkout_intent_auth_user":
        return { data: args.provisioned_user_id === userId };
      case "finalize_paid_checkout_intent":
        Object.assign(intent, {
          status: "provisioned",
          provisioned_order_id: orderId,
          contract_confirmation_text: args.submitted_contract_confirmation_text,
          contract_confirmation_sha256:
            args.submitted_contract_confirmation_sha256,
        });
        return { data: [{ order_id: orderId, access_granted: true }] };
      case "claim_email_delivery":
        if (
          args.delivery_event_key !== eventKey ||
          intent.status !== "provisioned"
        )
          throw new Error("Unbekannter Versandauftrag");
        return {
          data: [
            {
              delivery_id: "delivery",
              claimed: delivery.status !== "sent",
              delivery_status: delivery.status,
            },
          ],
        };
      default:
        throw new Error(`Unbekannte RPC: ${name}`);
    }
  });
  const user = { id: userId, email, email_confirmed_at: contract.acceptedAt };
  mocks.admin.mockReturnValue({
    rpc,
    auth: { admin: { getUserById: async () => ({ data: { user } }) } },
    from(table: string) {
      if (table === "email_deliveries")
        return {
          update(values: { status: string }) {
            Object.assign(delivery, values);
            return { eq: vi.fn().mockReturnThis() };
          },
        };
      if (table !== "checkout_intents" && table !== "orders")
        throw new Error(`Unbekannte Tabelle: ${table}`);
      const row: Record<string, unknown> =
        table === "checkout_intents" ? intent : order;
      let found = true;
      const read = async () => ({ data: found ? { ...row } : null });
      return {
        select: vi.fn().mockReturnThis(),
        eq(key: string, value: unknown) {
          found &&= row[key] === value;
          return this;
        },
        single: read,
        maybeSingle: read,
      };
    },
  });
  return {
    reconcile: () => reconcileStripeCheckoutSession(sessionId),
    delivery,
    intent,
    order,
    rpc,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("Payment-first checkout and activation email", () => {
  it.each([
    ["cs_live_abc", bcc],
    ["cs_test_abc", undefined],
  ])(
    "sends one confirmation for %s and blind-copies only live purchases",
    async (sessionId, expectedBcc) => {
      const { reconcile, delivery, intent, rpc } = checkout(sessionId);
      expect(await reconcile()).toBe("paid");
      expect(await reconcile()).toBe("paid");
      expect(mocks.send).toHaveBeenCalledOnce();
      const [message, options] = mocks.send.mock.calls[0];
      expect(message.to).toBe(buyer);
      expect(message.bcc).toBe(expectedBcc);
      expect(message.cc).toBeUndefined();
      expect(message.text).toContain(orderId);
      expect(message.html).toContain(orderId);
      for (const content of [message.text, message.html]) {
        expect(content).toContain(
          "https://example.org/passwort-vergessen?reason=setup",
        );
        expect(content).not.toContain("token_hash=");
      }
      expect(message.text).not.toContain(bcc);
      expect(message.html).not.toContain(bcc);
      expect(options.idempotencyKey).toBe(eventKey);
      expect(message.attachments).toHaveLength(1);
      const attachment = message.attachments[0];
      expect(attachment.filename).toBe(`Vertragsbestaetigung-${orderId}.txt`);
      expect(attachment.content.toString("utf8")).toBe(
        intent.contract_confirmation_text,
      );
      expect(attachment.content.toString("utf8")).toContain("Hauptstraße 12");
      expect(
        createHash("sha256").update(attachment.content).digest("hex"),
      ).toBe(intent.contract_confirmation_sha256);
      expect(delivery).toMatchObject({
        status: "sent",
        provider_message_id: "message",
      });
      expect(
        rpc.mock.calls.filter(
          ([name]) => name === "finalize_paid_checkout_intent",
        ),
      ).toHaveLength(1);
    },
  );

  it("waits for payment before provisioning and sending", async () => {
    const { reconcile, rpc } = checkout("cs_live_abc", "unpaid");
    expect(await reconcile()).toBe("pending");
    expect(rpc).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("omits a redundant BCC when the buyer is the booking mailbox", async () => {
    const { reconcile } = checkout("cs_live_abc", "paid", bcc);
    await reconcile();
    expect(mocks.send).toHaveBeenCalledOnce();
    const [message] = mocks.send.mock.calls[0];
    expect(message.to).toBe(bcc);
    expect(message.bcc).toBeUndefined();
  });

  it("retries a rejected delivery with the same contract, BCC and provider key", async () => {
    const { reconcile, delivery, intent } = checkout("cs_live_abc");
    mocks.send.mockResolvedValueOnce({ error: { message: "Unavailable" } });
    expect(await reconcile()).toBe("paid");
    expect(delivery.status).toBe("failed");
    // Rebuilding from a different snapshot would change the attachment.
    intent.consent_snapshot.contract = {
      ...contract,
      termsText: "B".repeat(1500),
    };
    expect(await reconcile()).toBe("paid");
    expect(delivery.status).toBe("sent");
    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(mocks.send.mock.calls[0][0].bcc).toBe(bcc);
    expect(mocks.send.mock.calls[1]).toEqual(mocks.send.mock.calls[0]);
  });

  it("does not resend after the order was refunded", async () => {
    const { reconcile, order } = checkout("cs_live_abc");
    mocks.send.mockRejectedValueOnce(new Error("Unavailable"));
    await reconcile();
    order.payment_status = "refunded";
    await reconcile();
    expect(mocks.send).toHaveBeenCalledOnce();
  });
});
