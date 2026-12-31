import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stripeMocks = vi.hoisted(() => ({
  checkoutSession: null as null | Record<string, unknown>,
  confirm: vi.fn(),
  updateBillingAddress: vi.fn(),
  validateElements: vi.fn(),
  loadStripe: vi.fn(() => Promise.resolve({})),
  paymentElementOnLoadError: undefined as undefined | (() => void),
  paymentElementOnReady: undefined as undefined | (() => void),
  providerOptions: [] as unknown[],
  push: vi.fn(),
  replace: vi.fn(),
}));
const googleAds = vi.hoisted(() => ({ beginCheckout: vi.fn() }));

vi.mock("@/lib/client/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/client/funnel", () => ({
  cancelFunnelNavigation: vi.fn(),
  checkoutOpened: vi.fn(),
  funnelStep: vi.fn(),
}));
vi.mock("@/lib/client/google-ads", () => ({
  trackGoogleAdsBeginCheckout: googleAds.beginCheckout,
}));
vi.mock("@stripe/stripe-js/pure", () => ({
  loadStripe: stripeMocks.loadStripe,
}));
vi.mock("@stripe/react-stripe-js/checkout", () => ({
  CheckoutElementsProvider: ({
    children,
    options,
  }: PropsWithChildren<{ options: unknown }>) => {
    stripeMocks.providerOptions.push(options);
    return children;
  },
  PaymentElement: ({
    onLoadError,
    onReady,
  }: {
    onLoadError?: () => void;
    onReady?: () => void;
  }) => {
    stripeMocks.paymentElementOnLoadError = onLoadError;
    stripeMocks.paymentElementOnReady = onReady;
    return <div>Stripe-Zahlungsformular</div>;
  },
  useCheckoutElements: () => {
    const session = stripeMocks.checkoutSession ?? {
      canConfirm: true,
      currency: "eur",
      discountAmounts: null,
      total: {
        discount: { minorUnitsAmount: 0 },
        subtotal: { minorUnitsAmount: 14900 },
        taxInclusive: { minorUnitsAmount: 2379 },
        taxExclusive: { minorUnitsAmount: 0 },
        total: { minorUnitsAmount: 14900 },
      },
    };
    return {
      type: "success" as const,
      checkout: {
        ...session,
        confirm: stripeMocks.confirm,
        updateBillingAddress: stripeMocks.updateBillingAddress,
        validateElements: stripeMocks.validateElements,
      },
    };
  },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: stripeMocks.push,
    replace: stripeMocks.replace,
    refresh: vi.fn(),
  }),
}));

import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { trackEvent } from "@/lib/client/analytics";
import {
  cancelFunnelNavigation,
  checkoutOpened,
  funnelStep,
} from "@/lib/client/funnel";
import { CONSENT_UPDATED_EVENT } from "@/lib/privacy-consent";

const product = {
  name: "Online-Schulung Wimpernverlängerung",
  unitAmount: 14900,
  currency: "EUR",
  taxBehavior: "inclusive",
  available: true,
};

const readySession = {
  clientSecret: "checkout_client_secret",
  sessionId: "cs_test_checkout",
  expiresAt: Math.floor(Date.now() / 1000) + 3600,
  product,
  totals: {
    status: "ready",
    subtotal: 14900,
    discount: 0,
    tax: 2379,
    total: 14900,
    conversionId: "start_0123456789abcdef0123456789abcdef",
    conversionValueCents: 12521,
    currency: "EUR",
    taxBehavior: "inclusive",
    automaticTaxEnabled: true,
    automaticTaxStatus: "complete",
  },
};

const readyStripeCheckoutSession = {
  canConfirm: true,
  currency: "eur",
  discountAmounts: null,
  total: {
    discount: { minorUnitsAmount: 0 },
    subtotal: { minorUnitsAmount: 14900 },
    taxInclusive: { minorUnitsAmount: 2379 },
    taxExclusive: { minorUnitsAmount: 0 },
    total: { minorUnitsAmount: 14900 },
  },
};

const discountedTotals = {
  ...readySession.totals,
  discount: 2980,
  tax: 1903,
  total: 11920,
  conversionValueCents: 10017,
};

const discountedStripeCheckoutSession = {
  ...readyStripeCheckoutSession,
  discountAmounts: [
    {
      promotionCode: "ZURUECK20",
      displayName: "20 % Rückkehr-Rabatt",
      percentOff: 20,
      minorUnitsAmount: 2980,
      amount: "29,80 €",
      recurring: null,
    },
  ],
  total: {
    ...readyStripeCheckoutSession.total,
    discount: { minorUnitsAmount: 2980 },
    taxInclusive: { minorUnitsAmount: 1903 },
    total: { minorUnitsAmount: 11920 },
  },
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function reachBillingStep(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(/^Vorname/), "Erika");
  await user.type(screen.getByLabelText(/^Nachname/), "Mustermann");
  await user.type(screen.getByLabelText(/^E-Mail-Adresse/), "erika@example.de");
  await user.click(screen.getByRole("button", { name: /Weiter zur Adresse/ }));
  await screen.findByRole("heading", { name: "Rechnungsdaten" });
}

async function reachPaymentStep(user: ReturnType<typeof userEvent.setup>) {
  await reachBillingStep(user);
  await user.type(
    screen.getByLabelText(/^Straße und Hausnummer/),
    "Musterweg 12",
  );
  await user.type(screen.getByLabelText(/^Postleitzahl/), "31633");
  await user.type(screen.getByLabelText(/^Ort/), "Leese");
  await user.click(
    screen.getByRole("button", { name: /Zur sicheren Zahlung/ }),
  );
  await screen.findByRole("heading", { name: "Sicher bezahlen" });
}

function checkoutFlowElement(resumePayment = false) {
  return (
    <CheckoutFlow
      product={product}
      publishableKey="pk_test_checkout"
      consentVersion="checkout-2026-07-22"
      resumePayment={resumePayment}
    />
  );
}

function renderFlow(resumePayment = false) {
  return render(checkoutFlowElement(resumePayment));
}

describe("Checkout-Zahlungsfluss", () => {
  const fetchMock = vi.fn();

  function mockReadySessionBackend(
    recoveryStatus?: object | (() => object),
    sessionResponse:
      | object
      | ((init?: RequestInit) => Response | Promise<Response>) = readySession,
  ) {
    fetchMock.mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/checkout/intent/status") {
          return Response.json(
            { error: "checkout_intent_required" },
            { status: 401 },
          );
        }
        if (
          url.startsWith("/api/checkout/intent/session?session_id=") &&
          !init?.method
        ) {
          const resolvedRecoveryStatus =
            typeof recoveryStatus === "function"
              ? recoveryStatus()
              : recoveryStatus;
          return resolvedRecoveryStatus
            ? Response.json(resolvedRecoveryStatus)
            : Response.json({ error: "status_unavailable" }, { status: 503 });
        }
        if (
          url === "/api/checkout/intent/client-error" &&
          init?.method === "POST"
        ) {
          return new Response(null, { status: 204 });
        }
        if (url === "/api/auth/session") {
          return Response.json({ authenticated: false });
        }
        if (url === "/api/checkout/intent" && init?.method === "POST") {
          return Response.json({ ok: true }, { status: 201 });
        }
        if (url === "/api/checkout/intent/session" && init?.method === "POST") {
          if (typeof sessionResponse === "function") {
            return sessionResponse(init);
          }
          return Response.json(sessionResponse, { status: 201 });
        }
        throw new Error(`Unexpected checkout request: ${url}`);
      },
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/checkout");
    stripeMocks.checkoutSession = null;
    stripeMocks.confirm.mockReset();
    stripeMocks.updateBillingAddress.mockReset().mockResolvedValue({
      type: "success",
      session: readyStripeCheckoutSession,
    });
    stripeMocks.validateElements.mockReset().mockResolvedValue({
      type: "success",
      session: readyStripeCheckoutSession,
    });
    stripeMocks.loadStripe.mockClear();
    stripeMocks.paymentElementOnLoadError = undefined;
    stripeMocks.paymentElementOnReady = undefined;
    stripeMocks.providerOptions.length = 0;
    stripeMocks.push.mockReset();
    stripeMocks.replace.mockReset();
    googleAds.beginCheckout.mockReset().mockResolvedValue(true);
    fetchMock
      .mockReset()
      .mockImplementation(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/checkout/intent/status") {
            return Response.json(
              { error: "checkout_intent_required" },
              { status: 401 },
            );
          }
          if (url === "/api/auth/session") {
            return Response.json({
              authenticated: false,
              emailVerified: false,
            });
          }
          if (url === "/api/checkout/intent" && init?.method === "POST") {
            return Response.json(
              { ok: true, ready: true, accountMode: "new" },
              { status: 201 },
            );
          }
          throw new Error(`Unexpected checkout request: ${url}`);
        },
      );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("öffnet nach der Zahlungsmaske die vorausgefüllte Adresse ohne erneute Kontaktmessung", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");

    const address = screen.getByRole("button", {
      name: "Zurück zu Rechnungsdaten",
    });
    fetchMock.mockResolvedValueOnce(
      Response.json({ message: "Die Zahlung wird geprüft." }, { status: 409 }),
    );
    await user.click(address);
    expect(await screen.findByText("Die Zahlung wird geprüft.")).toBeVisible();
    expect(screen.getByText("Stripe-Zahlungsformular")).toBeVisible();
    fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));
    await user.click(address);
    expect(await screen.findByLabelText(/^Straße und Hausnummer/)).toHaveValue(
      "Musterweg 12",
    );
    expect(fetchMock.mock.calls.slice(-2).map(([url]) => url)).toEqual([
      "/api/checkout/intent/cancel",
      "/api/checkout/intent",
    ]);
    expect(
      vi
        .mocked(funnelStep)
        .mock.calls.filter(([name]) => name === "swv_identity_complete"),
    ).toHaveLength(1);
    await user.click(
      screen.getByRole("button", { name: /Zur sicheren Zahlung/ }),
    );
    for (const box of await screen.findAllByRole("checkbox")) {
      expect(box).not.toBeChecked();
    }
    expect(stripeMocks.confirm).not.toHaveBeenCalled();
  });

  it("misst die Firmenrechnung erst nach erfolgreicher Validierung", async () => {
    const user = userEvent.setup();
    renderFlow();
    await reachBillingStep(user);
    await user.click(screen.getByRole("radio", { name: "Unternehmen" }));
    const next = screen.getByRole("button", { name: /Zur sicheren Zahlung/ });
    await user.click(next);
    expect(
      await screen.findByText("Bitte gib den Firmennamen ein."),
    ).toBeVisible();
    expect(funnelStep).toHaveBeenCalledExactlyOnceWith("swv_identity_complete");
    await user.type(screen.getByLabelText(/^Firmenname/), "Musterfirma");
    await user.type(
      screen.getByLabelText(/^Straße und Hausnummer/),
      "Musterweg 12",
    );
    await user.type(screen.getByLabelText(/^Postleitzahl/), "31633");
    await user.type(screen.getByLabelText(/^Ort/), "Leese");
    await user.click(next);
    await screen.findByRole("heading", { name: "Sicher bezahlen" });
    expect(vi.mocked(funnelStep).mock.calls).toEqual([
      ["swv_identity_complete"],
      ["swv_billing_complete"],
    ]);
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
  });

  it("zeigt eine abweichende Rechnungsadresse nur auf Wunsch und übergibt beide Firmenanschriften", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    renderFlow();
    await reachBillingStep(user);
    await user.click(screen.getByRole("radio", { name: "Unternehmen" }));
    await user.type(screen.getByLabelText(/^Firmenname/), "Musterfirma");
    await user.type(screen.getByLabelText(/^Straße/), "Musterweg 12");
    await user.type(screen.getByLabelText(/^Postleitzahl/), "31633");
    await user.type(screen.getByLabelText(/^Ort/), "Leese");
    const toggle = screen.getByRole("checkbox", {
      name: /Rechnungsadresse weicht/,
    });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(toggle).toBeChecked();
    const invoice = within(
      await screen.findByRole("group", {
        name: "Abweichende Rechnungsadresse",
      }),
    );
    await user.type(invoice.getByLabelText(/^Straße/), "Allee 12");
    await user.type(invoice.getByLabelText(/^Postleitzahl/), "01067");
    await user.type(invoice.getByLabelText(/^Ort/), "Dresden");
    await user.click(
      screen.getByRole("button", { name: /Zur sicheren Zahlung/ }),
    );
    await screen.findByRole("heading", { name: "Sicher bezahlen" });
    for (const checkbox of screen.getAllByRole("checkbox"))
      await user.click(checkbox);
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");
    const request = fetchMock.mock.calls.find(
      ([url]) => url === "/api/checkout/intent/session",
    );
    expect(JSON.parse(request?.[1].body)).toMatchObject({
      billingType: "business",
      street: "Musterweg 12",
      companyCountry: "DE",
      differentBillingAddress: true,
      billingStreet: "Allee 12",
      billingPostalCode: "01067",
      billingCity: "Dresden",
      billingCountry: "DE",
    });
  });

  it("behält Rechnungsdaten beim Zurückgehen aus dem Zahlungsschritt", async () => {
    const user = userEvent.setup();
    renderFlow();
    await reachPaymentStep(user);

    await user.click(screen.getByRole("button", { name: "Zurück" }));

    await screen.findByRole("heading", { name: "Rechnungsdaten" });
    expect(screen.getByLabelText(/^Straße und Hausnummer/)).toHaveValue(
      "Musterweg 12",
    );
    expect(screen.getByLabelText(/^Postleitzahl/)).toHaveValue("31633");
    expect(screen.getByLabelText(/^Ort/)).toHaveValue("Leese");
  });

  it("behält die Provider-Optionen bei einem Parent-Rerender referenzstabil", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    const view = renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
    expect(trackEvent).toHaveBeenCalledWith("checkout_payment_form_opened");
    expect(vi.mocked(funnelStep).mock.calls).toEqual([
      ["swv_identity_complete"],
      ["swv_billing_complete"],
    ]);

    act(() => stripeMocks.paymentElementOnReady?.());
    act(() => stripeMocks.paymentElementOnReady?.());
    expect(funnelStep).toHaveBeenNthCalledWith(3, "swv_payment_ready");
    expect(funnelStep).toHaveBeenCalledTimes(3);
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();

    const firstOptions = stripeMocks.providerOptions.at(-1);
    expect(firstOptions).toBeDefined();

    view.rerender(checkoutFlowElement());

    expect(stripeMocks.providerOptions.at(-1)).toBe(firstOptions);
  });

  it("sendet den Code an den Server und bestätigt exakt den von Stripe rabattierten Betrag", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend(undefined, (init) => {
      const body = JSON.parse(String(init?.body)) as { promotionCode?: string };
      if (body.promotionCode === "ZURUECK20") {
        stripeMocks.checkoutSession = discountedStripeCheckoutSession;
        return Response.json(
          {
            ...readySession,
            clientSecret: "discounted_checkout_client_secret",
            sessionId: "cs_test_discounted_checkout",
            totals: discountedTotals,
          },
          { status: 201 },
        );
      }
      return Response.json(readySession, { status: 201 });
    });
    stripeMocks.updateBillingAddress.mockResolvedValue({
      type: "success",
      session: discountedStripeCheckoutSession,
    });
    stripeMocks.validateElements.mockResolvedValue({
      type: "success",
      session: discountedStripeCheckoutSession,
    });
    stripeMocks.confirm.mockResolvedValue({ type: "success", session: {} });

    renderFlow();
    await reachPaymentStep(user);
    expect(
      screen.queryByRole("textbox", { name: "Rabattcode" }),
    ).not.toBeInTheDocument();
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");
    act(() => stripeMocks.paymentElementOnReady?.());
    await user.type(
      screen.getByRole("textbox", { name: "Rabattcode" }),
      " ZURUECK20 ",
    );
    await user.click(screen.getByRole("button", { name: "Code anwenden" }));
    await screen.findByText(/Code „ZURUECK20“ ist aktiv/);

    const sessionRequest = fetchMock.mock.calls.find(
      ([url, init]) =>
        url === "/api/checkout/intent/session" &&
        init?.method === "POST" &&
        JSON.parse(String(init.body)).promotionCode === "ZURUECK20",
    );
    expect(JSON.parse(String(sessionRequest?.[1]?.body))).toMatchObject({
      promotionCode: "ZURUECK20",
    });
    expect(screen.getByText(/Code „ZURUECK20“ ist aktiv/)).toBeVisible();
    expect(screen.getByText("Rabatt (ZURUECK20)")).toBeVisible();
    expect(screen.getByText("-29,80 €")).toBeVisible();
    expect(screen.getByText("19,03 €")).toBeVisible();
    expect(screen.getAllByText("119,20 €").length).toBeGreaterThanOrEqual(1);
    act(() => stripeMocks.paymentElementOnReady?.());
    expect(vi.mocked(funnelStep).mock.calls).toEqual([
      ["swv_identity_complete"],
      ["swv_billing_complete"],
      ["swv_payment_ready"],
    ]);
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: "Zahlungspflichtig bestellen" }),
    );

    await waitFor(() => expect(stripeMocks.confirm).toHaveBeenCalledOnce());
    expect(stripeMocks.replace).toHaveBeenCalledWith(
      "/zahlung-erfolgreich?session_id=cs_test_discounted_checkout",
    );
    expect(stripeMocks.updateBillingAddress).toHaveBeenCalledOnce();
    expect(stripeMocks.validateElements).toHaveBeenCalledOnce();
    expect(googleAds.beginCheckout).toHaveBeenCalledExactlyOnceWith({
      conversionId: readySession.totals.conversionId,
      value: 100.17,
      currency: "EUR",
    });
  });

  it("zeigt einen ungültigen Stripe-Code im geöffneten Zahlungsbereich an und erlaubt die Korrektur", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend(undefined, (init) => {
      const body = JSON.parse(String(init?.body)) as { promotionCode?: string };
      if (body.promotionCode === "ABGELAUFEN") {
        return Response.json(
          {
            error: "promotion_code_invalid",
            message:
              "Dieser Rabattcode ist ungültig, abgelaufen oder für diese Buchung nicht verfügbar.",
          },
          { status: 400 },
        );
      }
      if (body.promotionCode === "ZURUECK20") {
        stripeMocks.checkoutSession = discountedStripeCheckoutSession;
        return Response.json(
          {
            ...readySession,
            clientSecret: "discounted_checkout_client_secret",
            sessionId: "cs_test_discounted_checkout",
            totals: discountedTotals,
          },
          { status: 201 },
        );
      }
      return Response.json(readySession, { status: 201 });
    });

    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");
    await user.type(
      screen.getByRole("textbox", { name: "Rabattcode" }),
      "ABGELAUFEN",
    );
    await user.click(screen.getByRole("button", { name: "Code anwenden" }));
    expect(
      await screen.findByText(/ungültig, abgelaufen oder.*nicht verfügbar/),
    ).toBeVisible();
    expect(screen.getByText("Stripe-Zahlungsformular")).toBeVisible();

    const codeInput = screen.getByRole("textbox", { name: "Rabattcode" });
    await user.clear(codeInput);
    await user.type(codeInput, "ZURUECK20");
    await user.click(screen.getByRole("button", { name: "Code anwenden" }));
    expect(await screen.findByText("Stripe-Zahlungsformular")).toBeVisible();
    expect(screen.getByText("-29,80 €")).toBeVisible();
  });

  it("synchronisiert die Rechnungsadresse und validiert vor der Zahlungsbestätigung", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    stripeMocks.confirm.mockResolvedValue({ type: "success", session: {} });
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");

    await user.click(
      screen.getByRole("button", { name: "Zahlungspflichtig bestellen" }),
    );

    await waitFor(() => expect(stripeMocks.confirm).toHaveBeenCalledOnce());
    expect(stripeMocks.updateBillingAddress).toHaveBeenCalledWith({
      name: "Erika Mustermann",
      address: {
        line1: "Musterweg 12",
        postal_code: "31633",
        city: "Leese",
        country: "DE",
      },
    });
    expect(stripeMocks.validateElements).toHaveBeenCalledOnce();
    expect(
      stripeMocks.updateBillingAddress.mock.invocationCallOrder[0],
    ).toBeLessThan(stripeMocks.validateElements.mock.invocationCallOrder[0]);
    expect(
      stripeMocks.validateElements.mock.invocationCallOrder[0],
    ).toBeLessThan(googleAds.beginCheckout.mock.invocationCallOrder[0]);
    expect(googleAds.beginCheckout.mock.invocationCallOrder[0]).toBeLessThan(
      stripeMocks.confirm.mock.invocationCallOrder[0],
    );
    expect(googleAds.beginCheckout).toHaveBeenCalledExactlyOnceWith({
      conversionId: readySession.totals.conversionId,
      value: 125.21,
      currency: "EUR",
    });
    expect(stripeMocks.confirm.mock.calls[0]?.[0]).not.toHaveProperty(
      "billingAddress",
    );
    expect(stripeMocks.confirm.mock.calls[0]?.[0]).not.toHaveProperty(
      "returnUrl",
    );
  });

  it("löst auch bei späterer Einwilligung erst beim Bezahlversuch aus und wartet nie auf Ads", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    googleAds.beginCheckout.mockReturnValue(new Promise(() => {}));
    stripeMocks.confirm.mockResolvedValue({ type: "success", session: {} });
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
    act(() => stripeMocks.paymentElementOnReady?.());
    window.dispatchEvent(new CustomEvent(CONSENT_UPDATED_EVENT));
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Zahlungspflichtig bestellen" }),
    );
    await waitFor(() => expect(stripeMocks.confirm).toHaveBeenCalledOnce());
    expect(googleAds.beginCheckout).toHaveBeenCalledOnce();
  });

  it.each([
    { conversionValueCents: null },
    { conversionId: "cs_live_forbidden" },
  ])(
    "bestätigt die Zahlung ohne Ads, wenn die Messdaten unvollständig sind (%o)",
    async (fields) => {
      const user = userEvent.setup();
      mockReadySessionBackend(undefined, {
        ...readySession,
        totals: { ...readySession.totals, ...fields },
      });
      stripeMocks.confirm.mockResolvedValue({ type: "success", session: {} });
      renderFlow();
      await reachPaymentStep(user);
      for (const checkbox of screen.getAllByRole("checkbox"))
        await user.click(checkbox);
      await user.click(
        screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
      );
      await user.click(
        await screen.findByRole("button", {
          name: "Zahlungspflichtig bestellen",
        }),
      );
      expect(stripeMocks.confirm).toHaveBeenCalledOnce();
      expect(googleAds.beginCheckout).not.toHaveBeenCalled();
    },
  );

  it("bietet eine sichere Wiederaufnahme an, wenn Stripe die Zahlungsmethoden nicht laden kann", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");

    act(() => stripeMocks.paymentElementOnLoadError?.());

    expect(
      await screen.findByText(/Zahlungsmethoden wurden kurz unterbrochen/),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Zahlungsmethoden neu laden" }),
    ).toHaveAttribute("href", "/checkout?payment=recovering&resume=payment");
    expect(screen.queryByText(/Loading chunk/i)).not.toBeInTheDocument();
    expect(trackEvent).toHaveBeenCalledWith(
      "checkout_payment_methods_load_error",
    );
    expect(funnelStep).toHaveBeenCalledWith("swv_billing_complete");
    expect(funnelStep).not.toHaveBeenCalledWith("swv_payment_ready");
    act(() => stripeMocks.paymentElementOnReady?.());
    expect(funnelStep).not.toHaveBeenCalledWith("swv_payment_ready");
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
  });

  it("stellt nach externem Abbruch direkt wieder die Zahlungsmethoden bereit", async () => {
    fetchMock.mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/checkout/intent/status") {
          return Response.json({
            ready: true,
            status: "open",
            phase: "payment",
            identity: {
              firstName: "Erika",
              lastName: "Mustermann",
              email: "erika@example.de",
            },
            billing: {
              billingType: "private",
              firstName: "Erika",
              lastName: "Mustermann",
              street: "Musterweg 12",
              postalCode: "31633",
              city: "Leese",
              country: "DE",
              differentBillingAddress: false,
            },
          });
        }
        if (url === "/api/checkout/intent/session" && init?.method === "POST") {
          return Response.json(readySession, { status: 201 });
        }
        throw new Error(`Unexpected checkout request: ${url}`);
      },
    );

    renderFlow(true);

    expect(await screen.findByText("Stripe-Zahlungsformular")).toBeVisible();
    expect(cancelFunnelNavigation).toHaveBeenCalled();
    expect(checkoutOpened).not.toHaveBeenCalled();
    expect(funnelStep).not.toHaveBeenCalled();
    act(() => stripeMocks.paymentElementOnReady?.());
    expect(funnelStep).toHaveBeenCalledExactlyOnceWith("swv_payment_ready");
    expect(
      screen.getByRole("heading", { name: "Sicher bezahlen" }),
    ).toBeVisible();
    const sessionRequest = fetchMock.mock.calls.find(
      ([url, init]) =>
        url === "/api/checkout/intent/session" && init?.method === "POST",
    );
    expect(sessionRequest).toBeDefined();
    expect(JSON.parse(String(sessionRequest?.[1]?.body))).toMatchObject({
      firstName: "Erika",
      lastName: "Mustermann",
      street: "Musterweg 12",
      postalCode: "31633",
      city: "Leese",
      termsAccepted: true,
      earlyAccessAccepted: true,
      consentVersion: "checkout-2026-07-22",
    });
  });

  it("stellt beim Wiederaufnehmen einen bereits angewendeten Stripe-Rabatt wieder her", async () => {
    fetchMock.mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/checkout/intent/status") {
          return Response.json({
            ready: true,
            status: "open",
            phase: "payment",
            identity: {
              firstName: "Erika",
              lastName: "Mustermann",
              email: "erika@example.de",
            },
            billing: {
              billingType: "private",
              firstName: "Erika",
              lastName: "Mustermann",
              street: "Musterweg 12",
              postalCode: "31633",
              city: "Leese",
              country: "DE",
              differentBillingAddress: false,
            },
          });
        }
        if (url === "/api/checkout/intent/session" && init?.method === "POST") {
          return Response.json(
            { ...readySession, totals: discountedTotals },
            { status: 201 },
          );
        }
        throw new Error(`Unexpected checkout request: ${url}`);
      },
    );
    stripeMocks.checkoutSession = discountedStripeCheckoutSession;

    renderFlow(true);

    expect(await screen.findByText("Stripe-Zahlungsformular")).toBeVisible();
    expect(screen.getByText(/Code „ZURUECK20“ ist aktiv/)).toBeVisible();
    expect(screen.getByText("-29,80 €")).toBeVisible();
    expect(screen.getByText("19,03 €")).toBeVisible();
    expect(screen.getAllByText("119,20 €").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.queryByRole("textbox", { name: "Rabattcode" }),
    ).not.toBeInTheDocument();
  });

  it("bestätigt bei einer abgelehnten Rechnungsadresse keine Zahlung", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    stripeMocks.updateBillingAddress.mockResolvedValue({
      type: "error",
      error: {
        message: "Rechnungsadresse konnte nicht synchronisiert werden.",
        code: null,
      },
    });
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");

    await user.click(
      screen.getByRole("button", { name: "Zahlungspflichtig bestellen" }),
    );

    await waitFor(() =>
      expect(stripeMocks.updateBillingAddress).toHaveBeenCalledOnce(),
    );
    expect(
      await screen.findByText(
        "Rechnungsadresse konnte nicht synchronisiert werden.",
      ),
    ).toBeVisible();
    expect(stripeMocks.validateElements).not.toHaveBeenCalled();
    expect(stripeMocks.confirm).not.toHaveBeenCalled();
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
  });

  it("bestätigt nicht, solange Stripe die Session nicht freigegeben hat", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    stripeMocks.validateElements.mockResolvedValue({
      type: "success",
      session: { ...readyStripeCheckoutSession, canConfirm: false },
    });
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");

    const confirmButton = screen.getByRole("button", {
      name: "Zahlungspflichtig bestellen",
    });
    await user.click(confirmButton);

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(stripeMocks.updateBillingAddress).toHaveBeenCalledOnce();
    expect(stripeMocks.validateElements).toHaveBeenCalledOnce();
    expect(stripeMocks.confirm).not.toHaveBeenCalled();
    expect(confirmButton).toBeEnabled();
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
  });

  it("bestätigt bei ungültigen Stripe-Elementen keine Zahlung", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend();
    stripeMocks.validateElements.mockResolvedValue({
      type: "error",
      error: {
        message: "Bitte vervollständige deine Kartendaten.",
        code: "validation_error",
        validation_errors: [],
      },
    });
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");

    await user.click(
      screen.getByRole("button", { name: "Zahlungspflichtig bestellen" }),
    );

    expect(
      await screen.findByText("Bitte vervollständige deine Kartendaten."),
    ).toBeVisible();
    expect(stripeMocks.confirm).not.toHaveBeenCalled();
    expect(googleAds.beginCheckout).not.toHaveBeenCalled();
  });

  it.each([
    ["bezahlten", { paymentStatus: "paid", sessionStatus: "open" }],
    ["abgeschlossenen", { paymentStatus: "unpaid", sessionStatus: "complete" }],
  ])(
    "stellt einen %s Checkout nach einer Confirm-Ausnahme serverseitig wieder her",
    async (_label, remoteSession) => {
      const user = userEvent.setup();
      const redirectUrl = "/zahlung-erfolgreich?session_id=cs_test_checkout";
      mockReadySessionBackend({
        ready: true,
        status: "open",
        phase: "payment",
        redirectUrl,
        ...remoteSession,
      });
      stripeMocks.confirm.mockRejectedValue(new Error("network interrupted"));
      renderFlow();
      await reachPaymentStep(user);
      for (const checkbox of screen.getAllByRole("checkbox")) {
        await user.click(checkbox);
      }
      await user.click(
        screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
      );
      await screen.findByText("Stripe-Zahlungsformular");

      await user.click(
        screen.getByRole("button", { name: "Zahlungspflichtig bestellen" }),
      );

      await waitFor(() => {
        const navigations = [
          ...stripeMocks.push.mock.calls,
          ...stripeMocks.replace.mock.calls,
        ];
        expect(navigations).toContainEqual([redirectUrl]);
      });
      expect(stripeMocks.confirm).toHaveBeenCalledOnce();
    },
  );

  it("meldet nach offener unbezahlter Session präzise den sicheren Wiederholungszustand", async () => {
    const user = userEvent.setup();
    mockReadySessionBackend({
      ready: true,
      status: "open",
      phase: "payment",
      paymentStatus: "unpaid",
      sessionStatus: "open",
      redirectUrl: null,
    });
    stripeMocks.confirm
      .mockRejectedValueOnce(new Error("network interrupted"))
      .mockResolvedValueOnce({ type: "success", session: {} });
    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }
    await user.click(
      screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
    );
    await screen.findByText("Stripe-Zahlungsformular");

    const confirmButton = screen.getByRole("button", {
      name: "Zahlungspflichtig bestellen",
    });
    await user.click(confirmButton);

    expect(await screen.findByText(/keine Belastung bestätigt/i)).toBeVisible();
    expect(confirmButton).toBeEnabled();
    expect(stripeMocks.push).not.toHaveBeenCalled();
    expect(stripeMocks.replace).not.toHaveBeenCalled();

    await user.click(confirmButton);
    await waitFor(() => expect(stripeMocks.confirm).toHaveBeenCalledTimes(2));
  });

  it("serialisiert Vorbereitung, Bestätigung und Abbruch und setzt danach lokal zurück", async () => {
    const user = userEvent.setup();
    const sessionRequest = deferred<Response>();
    const confirmRequest = deferred<never>();
    const cancelRequest = deferred<Response>();

    fetchMock.mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/checkout/intent/status") {
          return Response.json(
            { error: "checkout_intent_required" },
            { status: 401 },
          );
        }
        if (url === "/api/auth/session") {
          return Response.json({ authenticated: false });
        }
        if (url === "/api/checkout/intent" && init?.method === "POST") {
          return Response.json({ ok: true }, { status: 201 });
        }
        if (
          url === "/api/checkout/intent/client-error" &&
          init?.method === "POST"
        ) {
          return new Response(null, { status: 204 });
        }
        if (
          url.startsWith("/api/checkout/intent/session?session_id=") &&
          !init?.method
        ) {
          return Response.json({
            sessionStatus: "open",
            paymentStatus: "unpaid",
          });
        }
        if (url === "/api/checkout/intent/session" && init?.method === "POST") {
          return sessionRequest.promise;
        }
        if (url === "/api/checkout/intent/cancel" && init?.method === "POST") {
          return cancelRequest.promise;
        }
        throw new Error(`Unexpected checkout request: ${url}`);
      },
    );
    stripeMocks.confirm.mockReturnValue(confirmRequest.promise);

    renderFlow();
    await reachPaymentStep(user);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await user.click(checkbox);
    }

    const prepareButton = screen.getByRole("button", {
      name: /Sichere Zahlung öffnen/,
    });
    act(() => {
      prepareButton.click();
      prepareButton.click();
    });

    expect(
      fetchMock.mock.calls.filter(
        ([url, init]) =>
          url === "/api/checkout/intent/session" && init?.method === "POST",
      ),
    ).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Zurück zu Rechnungsdaten" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Zurück" })).toBeDisabled();

    await act(async () => {
      sessionRequest.resolve(Response.json(readySession, { status: 201 }));
      await sessionRequest.promise;
    });
    await screen.findByText("Stripe-Zahlungsformular");

    const confirmButton = screen.getByRole("button", {
      name: "Zahlungspflichtig bestellen",
    });
    act(() => {
      confirmButton.click();
      confirmButton.click();
    });
    await waitFor(() => expect(stripeMocks.confirm).toHaveBeenCalledTimes(1));
    expect(stripeMocks.validateElements).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: "Zurück zu Rechnungsdaten" }),
    ).toBeDisabled();

    await act(async () => {
      confirmRequest.reject(new Error("Stripe network failure"));
      await confirmRequest.promise.catch(() => undefined);
    });
    expect(await screen.findByText(/keine Belastung bestätigt/i)).toBeVisible();
    expect(confirmButton).toBeEnabled();

    const cancelButton = screen.getByRole("button", {
      name: "Buchung abbrechen",
    });
    act(() => {
      cancelButton.click();
      cancelButton.click();
    });
    expect(
      fetchMock.mock.calls.filter(
        ([url, init]) =>
          url === "/api/checkout/intent/cancel" && init?.method === "POST",
      ),
    ).toHaveLength(1);

    await act(async () => {
      cancelRequest.resolve(
        Response.json({
          ok: true,
          redirectUrl: "/checkout?payment=cancelled",
        }),
      );
      await cancelRequest.promise;
    });

    await waitFor(() =>
      expect(screen.getByLabelText(/^Vorname/)).toBeVisible(),
    );
    expect(window.location.pathname).toBe("/checkout");
    expect(window.location.search).toBe("?payment=cancelled");
  });

  it.each(["checkout_session_already_open", "checkout_session_immutable"])(
    "führt bei %s kontrolliert zur Identitätsprüfung zurück",
    async (error) => {
      const user = userEvent.setup();
      fetchMock.mockImplementation(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/checkout/intent/status") {
            return Response.json(
              { error: "checkout_intent_required" },
              { status: 401 },
            );
          }
          if (url === "/api/auth/session") {
            return Response.json({ authenticated: false });
          }
          if (url === "/api/checkout/intent" && init?.method === "POST") {
            return Response.json({ ok: true }, { status: 201 });
          }
          if (
            url === "/api/checkout/intent/session" &&
            init?.method === "POST"
          ) {
            return Response.json(
              {
                error,
                message:
                  "Ein früherer Zahlungsbereich muss wiederhergestellt werden.",
              },
              { status: 409 },
            );
          }
          if (
            url === "/api/checkout/intent/cancel" &&
            init?.method === "POST"
          ) {
            return Response.json({ ok: true });
          }
          throw new Error(`Unexpected checkout request: ${url}`);
        },
      );

      renderFlow();
      await reachPaymentStep(user);
      for (const checkbox of screen.getAllByRole("checkbox")) {
        await user.click(checkbox);
      }
      await user.click(
        screen.getByRole("button", { name: /Sichere Zahlung öffnen/ }),
      );

      const recover = await screen.findByRole("button", {
        name: "Buchung neu beginnen",
      });
      await user.click(recover);

      expect(await screen.findByLabelText(/^Vorname/)).toBeVisible();
      expect(
        fetchMock.mock.calls.filter(
          ([url, init]) =>
            url === "/api/checkout/intent/cancel" && init?.method === "POST",
        ),
      ).toHaveLength(1);
    },
  );
});
