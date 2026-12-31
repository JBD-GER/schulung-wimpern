import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  query: "session_id=cs_test_confirmed",
}));
const googleAds = vi.hoisted(() => ({ purchase: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
vi.mock("@/lib/client/google-ads", () => ({
  trackGoogleAdsPurchase: googleAds.purchase,
}));

import { PaymentStatus } from "@/components/checkout/payment-status";
import {
  CONSENT_COOKIE,
  CONSENT_UPDATED_EVENT,
  cookieConsentVersion,
  serializePrivacyConsent,
} from "@/lib/privacy-consent";

describe("Zahlungserfolg", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    navigation.replace.mockReset();
    navigation.query = "session_id=cs_test_confirmed";
    googleAds.purchase.mockReset().mockResolvedValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("misst nach verspäteter Bestätigung und Reload genau einmal je Bestellung", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", location.origin);
    const cookie = serializePrivacyConsent({
      version: cookieConsentVersion(),
      necessary: true,
      analytics: false,
      marketing: true,
      updatedAt: new Date().toISOString(),
    });
    document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(cookie)}; Path=/`;
    // Keep this test local even if the test DOM supports external scripts.
    const tag = document.createElement("script");
    tag.id = "swv-google-ads-tag";
    tag.dataset.loaded = "true";
    document.head.append(tag);
    const conversions: unknown[] = [];
    vi.stubGlobal(
      "gtag",
      (type: string, name: string, data: { event_callback(): void }) => {
        if (type !== "event" || name !== "conversion") return;
        conversions.push(data);
        data.event_callback();
      },
    );
    const first = "50000000-0000-4000-8000-000000000007";
    const second = "50000000-0000-4000-8000-000000000008";
    const confirmed = (transactionId: string) =>
      Response.json({
        status: "active",
        order: {
          transactionId,
          productName: "Online-Schulung Wimpernverlängerung",
          amountTotal: 14900,
          conversionValueCents: 12521,
          currency: "eur",
          taxAmount: 2379,
        },
      });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ status: "pending" }))
        .mockResolvedValueOnce(confirmed(first))
        .mockResolvedValueOnce(confirmed(first))
        .mockResolvedValueOnce(confirmed(second)),
    );
    try {
      for (let visit = 0; visit < 3; visit++) {
        vi.resetModules();
        const ads = await vi.importActual<
          typeof import("@/lib/client/google-ads")
        >("@/lib/client/google-ads");
        googleAds.purchase.mockImplementation(ads.trackGoogleAdsPurchase);
        const page = render(<PaymentStatus />);
        await act(async () => vi.advanceTimersByTimeAsync(0));
        if (visit === 0) {
          expect(conversions).toHaveLength(0);
          await act(async () => vi.advanceTimersByTimeAsync(2200));
        }
        await act(async () => vi.advanceTimersByTimeAsync(5000));
        expect(navigation.replace).toHaveBeenLastCalledWith("/dashboard");
        page.unmount();
      }
      expect(conversions).toEqual(
        [first, second].map((id) =>
          expect.objectContaining({
            send_to: "AW-17687107752/CYkbCMihnM8dEKix7_FB",
            transaction_id: id,
            value: 125.21,
            currency: "EUR",
          }),
        ),
      );
    } finally {
      document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/`;
      tag.remove();
      localStorage.clear();
      sessionStorage.clear();
    }
  });

  it("sendet beim manuellen Aufruf ohne Zahlungsreferenz keinen Kauf", async () => {
    navigation.query = "";
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    render(<PaymentStatus />);
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(fetch).not.toHaveBeenCalled();
    expect(googleAds.purchase).not.toHaveBeenCalled();
  });

  it("holt ohne offene Erfolgsseite keine später eingetroffene Bestätigung ab", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ status: "pending" }));
    vi.stubGlobal("fetch", fetch);
    const view = render(<PaymentStatus />);
    await act(async () => vi.advanceTimersByTimeAsync(0));
    view.unmount();
    await act(async () => vi.advanceTimersByTimeAsync(300_000));
    expect(fetch).toHaveBeenCalledOnce();
    expect(googleAds.purchase).not.toHaveBeenCalled();
  });

  it("beendet die Statusabfrage nach fünf Minuten ohne Kaufmeldung", async () => {
    const fetch = vi.fn(async () => Response.json({ status: "pending" }));
    vi.stubGlobal("fetch", fetch);
    render(<PaymentStatus />);
    await act(async () => vi.advanceTimersByTimeAsync(300_000));
    expect(
      screen.getByRole("heading", { name: "Bestätigung dauert länger" }),
    ).toBeVisible();
    const polls = fetch.mock.calls.length;
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(fetch).toHaveBeenCalledTimes(polls);
    expect(googleAds.purchase).not.toHaveBeenCalled();
  });

  it.each([
    ["/dashboard?willkommen=1", "/dashboard?willkommen=1"],
    ["/dashboard", "/dashboard"],
    ["https://example.test/extern", "/dashboard"],
  ])(
    "zeigt die Bestätigung und beschränkt die Weiterleitung für %s auf das Dashboard",
    async (redirectUrl, expected) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              status: "active",
              redirectUrl,
              order: {
                transactionId: "50000000-0000-4000-8000-000000000001",
                productName: "Online-Schulung Wimpernverlängerung",
                amountTotal: 34900,
                conversionValueCents: 29329,
                currency: "eur",
                taxAmount: 5571,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        ),
      );

      render(<PaymentStatus />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
        await Promise.resolve();
      });

      expect(screen.getByLabelText("Bestellbestätigung")).toBeVisible();
      expect(
        screen.getByRole("heading", { name: "Bestellung abgeschlossen" }),
      ).toBeVisible();
      expect(
        screen.getByText(/automatisch zum Dashboard weitergeleitet/i),
      ).toBeVisible();
      expect(
        screen.getByText("Online-Schulung Wimpernverlängerung"),
      ).toBeVisible();
      expect(screen.getByText(/349,00/)).toBeVisible();
      expect(googleAds.purchase).toHaveBeenCalledWith(
        expect.objectContaining({
          transactionId: "50000000-0000-4000-8000-000000000001",
          value: 293.29,
          currency: "EUR",
          eventCallback: expect.any(Function),
        }),
      );
      expect(navigation.replace).not.toHaveBeenCalled();

      const eventCallback =
        googleAds.purchase.mock.calls[0]?.[0]?.eventCallback;
      await act(async () => eventCallback());
      expect(navigation.replace).toHaveBeenCalledWith(expected);
    },
  );

  it("zeigt eine bestätigte Doppelzahlung ohne automatische Weiterleitung", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "active",
            duplicatePayment: true,
            message:
              "Diese Zahlung ist bestätigt. Wir haben eine mögliche Doppelzahlung erkannt.",
            order: {
              transactionId: "50000000-0000-4000-8000-000000000002",
              productName: "Online-Schulung Wimpernverlängerung",
              amountTotal: 34900,
              conversionValueCents: 29329,
              currency: "eur",
              taxAmount: 5571,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    render(<PaymentStatus />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
    });

    expect(screen.getByText(/mögliche Doppelzahlung erkannt/i)).toBeVisible();
    expect(
      screen.getByRole("heading", { name: /Zahlung bestätigt.*bitte prüfen/i }),
    ).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(/Doppelbelastung/i);
    expect(googleAds.purchase).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("versucht den Kauf nach späterer Einwilligung erneut und blockiert die Navigation nie dauerhaft", async () => {
    googleAds.purchase.mockResolvedValue(false);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "active",
            order: {
              transactionId: "50000000-0000-4000-8000-000000000003",
              productName: "Online-Schulung Wimpernverlängerung",
              amountTotal: 34900,
              conversionValueCents: 29329,
              currency: "eur",
              taxAmount: 5571,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    render(<PaymentStatus />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
    });
    expect(googleAds.purchase).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(new CustomEvent(CONSENT_UPDATED_EVENT));
      await Promise.resolve();
    });
    expect(googleAds.purchase).toHaveBeenCalledTimes(2);
    expect(navigation.replace).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTimeAsync(4_999));
    expect(navigation.replace).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(navigation.replace).toHaveBeenCalledWith("/dashboard");
  });

  it.each([undefined, null, 0, -1, 12000.3, "10017", 11920, 11921])(
    "zeigt die Bestellung bei ungültigem Nettowert %s ohne Ads-Meldung an",
    async (conversionValueCents) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          Response.json({
            status: "active",
            order: {
              transactionId: "50000000-0000-4000-8000-000000000004",
              productName: "Online-Schulung Wimpernverlängerung",
              amountTotal: 11920,
              conversionValueCents,
              currency: "eur",
              taxAmount: 1903,
            },
          }),
        ),
      );

      render(<PaymentStatus />);
      await act(async () => vi.advanceTimersByTimeAsync(0));
      expect(screen.getByText(/119,20/)).toBeVisible();
      await act(async () => vi.advanceTimersByTimeAsync(5000));
      expect(navigation.replace).toHaveBeenCalledWith("/dashboard");
      expect(googleAds.purchase).not.toHaveBeenCalled();
    },
  );

  it("meldet den rabattierten Nettowert erst nach einer aktiven Zahlungsbestätigung", async () => {
    const order = {
      transactionId: "50000000-0000-4000-8000-000000000005",
      productName: "Online-Schulung Wimpernverlängerung",
      amountTotal: 11920,
      conversionValueCents: 10017,
      currency: "eur",
      taxAmount: 1903,
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ status: "pending", order }))
        .mockResolvedValueOnce(Response.json({ status: "active", order })),
    );
    render(<PaymentStatus />);
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(googleAds.purchase).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(2200));
    expect(googleAds.purchase).toHaveBeenCalledExactlyOnceWith({
      transactionId: order.transactionId,
      value: 100.17,
      currency: "EUR",
      eventCallback: expect.any(Function),
    });
  });

  it("bietet bei fehlendem Cookie und fehlender Anmeldung sofort Hilfe ohne Kaufmeldung an", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ error: "checkout_intent_required" }, { status: 401 }),
      )
      .mockResolvedValueOnce(
        Response.json({ error: "authentication_required" }, { status: 401 }),
      );
    vi.stubGlobal("fetch", fetch);
    render(<PaymentStatus />);
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByText(/Bitte zahle nicht erneut/)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Passwort festlegen" }),
    ).toHaveAttribute("href", "/passwort-vergessen?reason=setup");
    expect(screen.getByRole("link", { name: "Sicher anmelden" })).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(googleAds.purchase).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("verwendet auch nach einem externen Rücksprung ausschließlich die bestätigten Bestelldaten", async () => {
    const order = {
      transactionId: "50000000-0000-4000-8000-000000000006",
      productName: "Online-Schulung Wimpernverlängerung",
      amountTotal: 12521,
      conversionValueCents: 12521,
      currency: "eur",
      taxAmount: 0,
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ error: "checkout_intent_required" }, { status: 401 }),
      )
      .mockResolvedValueOnce(Response.json({ status: "active", order }));
    vi.stubGlobal("fetch", fetch);
    render(<PaymentStatus />);
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fetch.mock.calls[1][0]).toBe(
      "/api/checkout/status?session_id=cs_test_confirmed",
    );
    expect(googleAds.purchase).toHaveBeenCalledExactlyOnceWith({
      transactionId: order.transactionId,
      value: 125.21,
      currency: "EUR",
      eventCallback: expect.any(Function),
    });
  });

  it("verweigert den Erfolgszustand ohne serverseitige UUID der Bestellung", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "active",
            order: {
              transactionId: "cs_test_confirmed",
              productName: "Online-Schulung Wimpernverlängerung",
              amountTotal: 14900,
              conversionValueCents: 12521,
              currency: "eur",
              taxAmount: 2379,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    render(<PaymentStatus />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
    });

    expect(
      screen.getByRole("heading", { name: "Zahlung nicht bestätigt" }),
    ).toBeVisible();
    expect(
      screen.queryByLabelText("Bestellbestätigung"),
    ).not.toBeInTheDocument();
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(googleAds.purchase).not.toHaveBeenCalled();
  });

  it("beendet Polling bei administrativ gesperrtem Zugang ohne neuen Checkout-Link", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "revoked",
            message:
              "Diese Zahlung ist erfasst, der Kurszugang wurde administrativ gesperrt.",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    render(<PaymentStatus />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
    });

    expect(
      screen.getByRole("heading", { name: /Kurszugang gesperrt/i }),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /Checkout/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Support/i })).toBeVisible();
    expect(googleAds.purchase).not.toHaveBeenCalled();
  });

  it("leitet eine bei PayPal abgebrochene Zahlung zu den Zahlungsmethoden zurück", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          status: "cancelled",
          redirectUrl: "/checkout?payment=cancelled&resume=payment",
        }),
      ),
    );

    render(<PaymentStatus />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
    });

    expect(navigation.replace).toHaveBeenCalledWith(
      "/checkout?payment=cancelled&resume=payment",
    );
    expect(googleAds.purchase).not.toHaveBeenCalled();
  });
});
