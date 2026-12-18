import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CONSENT_COOKIE,
  serializePrivacyConsent,
  type PrivacyConsent,
} from "@/lib/privacy-consent";

type GoogleAdsBrowser = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

const conversionId = "start_0123456789abcdef0123456789abcdef";
const purchaseId = "e6cfa4a3-03e2-4c0c-8301-fa973760e671";
const consent: PrivacyConsent = {
  version: "cookies-google-ads-v1",
  necessary: true,
  analytics: false,
  marketing: true,
  updatedAt: "2026-07-22T10:00:00.000Z",
};

function setConsent(marketing: boolean): void {
  document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(
    serializePrivacyConsent({ ...consent, marketing }),
  )}; Path=/; SameSite=Lax`;
}

function commands(): unknown[][] {
  return ((window as GoogleAdsBrowser).dataLayer ?? []).map((command) =>
    Array.from(command as ArrayLike<unknown>),
  );
}

function finishScriptLoad(): void {
  const script = document.getElementById("swv-google-ads-tag");
  expect(script).toBeInstanceOf(HTMLScriptElement);
  script?.dispatchEvent(new Event("load"));
}

function installGoogleTagProcessor(): void {
  const browser = window as GoogleAdsBrowser;
  browser.gtag = (...args: unknown[]) => {
    (browser.dataLayer ??= []).push(args);
    if (args[0] !== "event" || args[1] !== "conversion") return;
    const parameters = args[2] as { event_callback?: () => void };
    queueMicrotask(() => parameters.event_callback?.());
  };
}

describe("Google Ads Conversion-Tracking", () => {
  beforeEach(() => {
    vi.resetModules();
    document.head.innerHTML = "";
    document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/`;
    window.localStorage.clear();
    window.sessionStorage.clear();
    delete (window as GoogleAdsBrowser).dataLayer;
    delete (window as GoogleAdsBrowser).gtag;
    vi.stubEnv("NEXT_PUBLIC_COOKIE_CONSENT_VERSION", consent.version);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", window.location.origin);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("ordnet den beiden Netto-Ereignissen die richtigen neuen Google-Ads-Ziele zu", async () => {
    const ads = await import("@/lib/client/google-ads");
    expect(ads.GOOGLE_ADS_PURCHASE_DESTINATION).toBe(
      "AW-17687107752/CYkbCMihnM8dEKix7_FB",
    );
    expect(ads.GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION).toBe(
      "AW-17687107752/mBgxCKulnM8dEKix7_FB",
    );
  });

  it("lädt ohne Marketing-Einwilligung weder Google noch eine Conversion", async () => {
    const { trackGoogleAdsBeginCheckout } =
      await import("@/lib/client/google-ads");

    await expect(
      trackGoogleAdsBeginCheckout({
        conversionId,
        value: 149,
        currency: "EUR",
      }),
    ).resolves.toBe(false);
    expect(document.getElementById("swv-google-ads-tag")).toBeNull();
    expect((window as GoogleAdsBrowser).dataLayer).toBeUndefined();
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });

  it("setzt schon vor der Auswahl alle vier Signale lokal auf denied, ohne das Skript zu laden", async () => {
    const { syncGoogleAdsConsent } = await import("@/lib/client/google-ads");
    await syncGoogleAdsConsent(null);
    await syncGoogleAdsConsent({ marketing: false });
    expect(commands()).toEqual([
      [
        "consent",
        "default",
        {
          analytics_storage: "denied",
          ad_personalization: "denied",
          ad_storage: "denied",
          ad_user_data: "denied",
        },
      ],
    ]);
    expect(document.getElementById("swv-google-ads-tag")).toBeNull();
  });

  it("verwirft Stripe-IDs, Testdaten ohne gültige Werte und Ereignisse auf fremden Hosts", async () => {
    setConsent(true);
    const { trackGoogleAdsBeginCheckout, trackGoogleAdsPurchase } =
      await import("@/lib/client/google-ads");
    const valid = { conversionId, value: 100.17, currency: "EUR" };
    await expect(
      trackGoogleAdsBeginCheckout({
        ...valid,
        conversionId: "cs_live_private",
      }),
    ).resolves.toBe(false);
    await expect(
      trackGoogleAdsPurchase({ ...valid, transactionId: "cs_live_private" }),
    ).resolves.toBe(false);
    await expect(
      trackGoogleAdsBeginCheckout({ ...valid, value: 0 }),
    ).resolves.toBe(false);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test");
    await expect(trackGoogleAdsBeginCheckout(valid)).resolves.toBe(false);
    await expect(
      trackGoogleAdsPurchase({ ...valid, transactionId: purchaseId }),
    ).resolves.toBe(false);
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
    expect(commands()).toEqual([]);
    expect(document.getElementById("swv-google-ads-tag")).toBeNull();
  });

  it("verwirft beim Widerruf unbestätigte Starts und Käufe auch bei blockiertem Tag", async () => {
    setConsent(true);
    const {
      syncGoogleAdsConsent,
      trackGoogleAdsPurchase,
      trackGoogleAdsBeginCheckout,
    } = await import("@/lib/client/google-ads");
    const start = trackGoogleAdsBeginCheckout({
      conversionId,
      currency: "EUR",
      value: 100,
    });
    const result = trackGoogleAdsPurchase({
      transactionId: purchaseId,
      currency: "EUR",
      value: 100,
    });
    expect(commands().filter(([name]) => name === "event")).toHaveLength(2);
    window.sessionStorage.setItem("swv:google-ads:v2:begin-checkout:abc", "1");
    window.localStorage.setItem("swv:google-ads:v2:purchase:abc", "1");
    window.localStorage.setItem("other", "preserve");
    (window as GoogleAdsBrowser).gtag = () => {
      throw new Error("blocked");
    };
    setConsent(false);
    await syncGoogleAdsConsent();
    await expect(start).resolves.toBe(false);
    await expect(result).resolves.toBe(false);
    expect(commands().some(([name]) => name === "event")).toBe(false);
    expect(document.getElementById("swv-google-ads-tag")).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(1);
    expect(window.localStorage.getItem("other")).toBe("preserve");
  });

  it("setzt Consent Mode v2 vor dem einmaligen Laden des Google-Tags", async () => {
    setConsent(true);
    const { GOOGLE_ADS_TAG_ID, syncGoogleAdsConsent } =
      await import("@/lib/client/google-ads");

    const firstLoad = syncGoogleAdsConsent();
    const script = document.getElementById(
      "swv-google-ads-tag",
    ) as HTMLScriptElement | null;
    const rawCommands = (window as GoogleAdsBrowser).dataLayer ?? [];
    expect(rawCommands).not.toHaveLength(0);
    expect(Array.isArray(rawCommands[0])).toBe(false);
    expect(Object.prototype.toString.call(rawCommands[0])).toBe(
      "[object Arguments]",
    );
    expect(script?.src).toBe(
      `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_TAG_ID}`,
    );
    expect(commands()[0]).toEqual([
      "consent",
      "default",
      {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "denied",
      },
    ]);
    expect(commands()[1]).toEqual([
      "consent",
      "update",
      {
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "denied",
        analytics_storage: "denied",
      },
    ]);

    finishScriptLoad();
    await expect(firstLoad).resolves.toBe(true);
    await expect(syncGoogleAdsConsent()).resolves.toBe(true);
    expect(document.querySelectorAll("#swv-google-ads-tag")).toHaveLength(1);
  });

  it("sendet den Start je Vorgang nur einmal, auch bei einer neuen Stripe-Sitzung", async () => {
    setConsent(true);
    const {
      GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION,
      syncGoogleAdsConsent,
      trackGoogleAdsBeginCheckout,
    } = await import("@/lib/client/google-ads");
    const ready = syncGoogleAdsConsent();
    finishScriptLoad();
    await ready;
    installGoogleTagProcessor();

    const conversion = {
      conversionId,
      value: 100.17,
      currency: "eur",
    };
    await expect(trackGoogleAdsBeginCheckout(conversion)).resolves.toBe(true);
    await expect(
      trackGoogleAdsBeginCheckout({ ...conversion, value: 125.21 }),
    ).resolves.toBe(false);

    vi.resetModules();
    const reloadedTracking = await import("@/lib/client/google-ads");
    await expect(
      reloadedTracking.trackGoogleAdsBeginCheckout(conversion),
    ).resolves.toBe(false);

    const events = commands().filter(
      (command) => command[0] === "event" && command[1] === "conversion",
    );
    expect(events).toHaveLength(1);
    expect(events[0]?.slice(0, 2)).toEqual(["event", "conversion"]);
    expect(events[0]?.[2]).toEqual(
      expect.objectContaining({
        send_to: GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION,
        transaction_id: conversionId,
        value: 100.17,
        currency: "EUR",
        event_callback: expect.any(Function),
        event_timeout: 2_000,
      }),
    );
  });

  it("stellt die Conversion schon vor dem langsamen Laden des Google-Tags in die Warteschlange", async () => {
    setConsent(true);
    const {
      GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION,
      trackGoogleAdsBeginCheckout,
    } = await import("@/lib/client/google-ads");

    const conversion = trackGoogleAdsBeginCheckout({
      conversionId,
      value: 149,
      currency: "EUR",
    });
    const event = commands().find(
      (command) => command[0] === "event" && command[1] === "conversion",
    );
    await expect(
      trackGoogleAdsBeginCheckout({
        conversionId,
        value: 149,
        currency: "EUR",
      }),
    ).resolves.toBe(false);
    expect(commands().filter(([name]) => name === "event")).toHaveLength(1);
    expect(event?.[2]).toEqual(
      expect.objectContaining({
        send_to: GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION,
      }),
    );

    installGoogleTagProcessor();
    finishScriptLoad();
    const callback = (event?.[2] as { event_callback?: () => void })
      ?.event_callback;
    callback?.();
    await expect(conversion).resolves.toBe(true);
  });

  it("wiederholt Conversions, die der fehlerhafte v1-Client nur lokal markiert hatte", async () => {
    setConsent(true);
    const { syncGoogleAdsConsent, trackGoogleAdsBeginCheckout } =
      await import("@/lib/client/google-ads");
    const ready = syncGoogleAdsConsent();
    finishScriptLoad();
    await ready;
    installGoogleTagProcessor();

    window.sessionStorage.setItem(
      `swv:google-ads:begin-checkout:${conversionId}`,
      "1",
    );

    await expect(
      trackGoogleAdsBeginCheckout({
        conversionId,
        value: 149,
        currency: "EUR",
      }),
    ).resolves.toBe(true);
    expect(
      window.sessionStorage.getItem(
        `swv:google-ads:v2:begin-checkout:${conversionId}`,
      ),
    ).toBe("1");
  });

  it("sendet den serverseitigen Auftragswert als deduplizierten Kauf", async () => {
    setConsent(true);
    const {
      GOOGLE_ADS_PURCHASE_DESTINATION,
      syncGoogleAdsConsent,
      trackGoogleAdsPurchase,
    } = await import("@/lib/client/google-ads");
    const ready = syncGoogleAdsConsent();
    finishScriptLoad();
    await ready;
    installGoogleTagProcessor();

    const conversion = {
      transactionId: "e6cfa4a3-03e2-4c0c-8301-fa973760e672",
      value: 149,
      currency: "EUR",
      eventCallback: vi.fn(),
    };
    await expect(trackGoogleAdsPurchase(conversion)).resolves.toBe(true);
    await expect(trackGoogleAdsPurchase(conversion)).resolves.toBe(false);

    vi.resetModules();
    const reloadedTracking = await import("@/lib/client/google-ads");
    await expect(
      reloadedTracking.trackGoogleAdsPurchase(conversion),
    ).resolves.toBe(false);

    const event = commands().find(
      (command) => command[0] === "event" && command[1] === "conversion",
    );
    expect(event?.slice(0, 2)).toEqual(["event", "conversion"]);
    expect(event?.[2]).toEqual(
      expect.objectContaining({
        send_to: GOOGLE_ADS_PURCHASE_DESTINATION,
        value: 149,
        currency: "EUR",
        transaction_id: conversion.transactionId,
        event_callback: expect.any(Function),
        event_timeout: 2_000,
      }),
    );
    expect(conversion.eventCallback).toHaveBeenCalledOnce();
  });

  it("erlaubt nach einem nicht verarbeiteten Google-Befehl einen sicheren Retry", async () => {
    setConsent(true);
    const { syncGoogleAdsConsent, trackGoogleAdsBeginCheckout } =
      await import("@/lib/client/google-ads");
    const ready = syncGoogleAdsConsent();
    finishScriptLoad();
    await ready;
    vi.useFakeTimers();

    try {
      const conversion = {
        conversionId,
        value: 149,
        currency: "EUR",
      };
      const ignoredAttempt = trackGoogleAdsBeginCheckout(conversion);
      await vi.advanceTimersByTimeAsync(10_250);
      await expect(ignoredAttempt).resolves.toBe(false);

      installGoogleTagProcessor();
      await expect(trackGoogleAdsBeginCheckout(conversion)).resolves.toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("bewahrt einen nicht bestätigten Kauf auf und sendet ihn später erneut", async () => {
    setConsent(true);
    const { trackGoogleAdsPurchase } = await import("@/lib/client/google-ads");
    vi.useFakeTimers();

    try {
      const transactionId = "e6cfa4a3-03e2-4c0c-8301-fa973760e674";
      const ignoredAttempt = trackGoogleAdsPurchase({
        transactionId,
        value: 149,
        currency: "EUR",
      });
      finishScriptLoad();
      await vi.advanceTimersByTimeAsync(10_250);
      await expect(ignoredAttempt).resolves.toBe(false);
      expect(
        window.localStorage.getItem(
          `swv:google-ads:v2:pending-purchase:${transactionId}`,
        ),
      ).not.toBeNull();

      installGoogleTagProcessor();
      await vi.advanceTimersByTimeAsync(15_000);
      expect(
        window.localStorage.getItem(
          `swv:google-ads:v2:pending-purchase:${transactionId}`,
        ),
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("holt einen nicht geladenen Start nach Rückkehr einmal mit der unveränderten Vorgangskennung nach", async () => {
    setConsent(true);
    const {
      trackGoogleAdsBeginCheckout,
      GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION,
    } = await import("@/lib/client/google-ads");
    vi.useFakeTimers();
    try {
      const start = trackGoogleAdsBeginCheckout({
        conversionId,
        value: 100.17,
        currency: "eur",
      });
      document
        .getElementById("swv-google-ads-tag")
        ?.dispatchEvent(new Event("error"));
      await expect(start).resolves.toBe(false);
      expect(commands().filter(([name]) => name === "event")).toHaveLength(0);
      const key = `swv:google-ads:v2:pending-begin-checkout:${conversionId}`;
      expect(window.sessionStorage.getItem(key)).toBeTruthy();
      expect(window.localStorage.length).toBe(0);

      vi.resetModules();
      const reloaded = await import("@/lib/client/google-ads");
      installGoogleTagProcessor();
      const ready = reloaded.syncGoogleAdsConsent();
      finishScriptLoad();
      await ready;
      await expect(reloaded.retryPendingGoogleAdsConversions()).resolves.toBe(
        1,
      );
      await expect(reloaded.retryPendingGoogleAdsConversions()).resolves.toBe(
        0,
      );
      expect(window.sessionStorage.getItem(key)).toBeNull();
      expect(commands().filter(([name]) => name === "event")).toEqual([
        [
          "event",
          "conversion",
          expect.objectContaining({
            send_to: GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION,
            transaction_id: conversionId,
            value: 100.17,
            currency: "EUR",
          }),
        ],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("wiederholt keine alten Bruttowerte, fremden Einträge, abgelaufenen oder bestätigten Käufe", async () => {
    setConsent(true);
    const {
      retryPendingGoogleAdsConversions,
      syncGoogleAdsConsent,
      trackGoogleAdsPurchase,
    } = await import("@/lib/client/google-ads");
    const ready = syncGoogleAdsConsent();
    finishScriptLoad();
    await ready;
    installGoogleTagProcessor();
    const alreadySent = "e6cfa4a3-03e2-4c0c-8301-fa973760e672";
    const expired = "e6cfa4a3-03e2-4c0c-8301-fa973760e673";
    const purchase = {
      kind: "purchase",
      value: 100.17,
      currency: "EUR",
      createdAt: Date.now(),
    };
    const prefix = "swv:google-ads:v2:pending-purchase:";
    window.localStorage.setItem(
      `swv:google-ads:v1:pending-purchase:${purchaseId}`,
      JSON.stringify({
        transactionId: purchaseId,
        value: 119.2,
        currency: "EUR",
        createdAt: Date.now(),
      }),
    );
    window.localStorage.setItem(
      `swv:google-ads:v2:purchase:${alreadySent}`,
      "1",
    );
    window.localStorage.setItem(
      prefix + alreadySent,
      JSON.stringify({ ...purchase, reference: alreadySent }),
    );
    window.localStorage.setItem(
      prefix + expired,
      JSON.stringify({
        ...purchase,
        reference: expired,
        createdAt: Date.now() - 91 * 86400_000,
      }),
    );
    window.localStorage.setItem(
      prefix + "different",
      JSON.stringify({ ...purchase, reference: purchaseId }),
    );
    window.sessionStorage.setItem(
      `swv:google-ads:v2:pending-begin-checkout:${conversionId}`,
      JSON.stringify({
        ...purchase,
        reference: conversionId,
        kind: "begin-checkout",
        createdAt: Date.now() - 49 * 3600_000,
      }),
    );
    await expect(retryPendingGoogleAdsConversions()).resolves.toBe(0);
    expect(window.localStorage.length).toBe(1);
    expect(window.sessionStorage.length).toBe(0);
    await expect(
      trackGoogleAdsPurchase({ ...purchase, transactionId: alreadySent }),
    ).resolves.toBe(false);
    expect(commands().filter(([name]) => name === "event")).toHaveLength(0);
    await expect(
      trackGoogleAdsPurchase({ ...purchase, transactionId: purchaseId }),
    ).resolves.toBe(true);
    expect(commands().filter(([name]) => name === "event")).toEqual([
      [
        "event",
        "conversion",
        expect.objectContaining({ value: 100.17, transaction_id: purchaseId }),
      ],
    ]);
  });

  it("stoppt Events nach Widerruf der Marketing-Einwilligung", async () => {
    setConsent(true);
    const { syncGoogleAdsConsent, trackGoogleAdsPurchase } =
      await import("@/lib/client/google-ads");
    const ready = syncGoogleAdsConsent();
    finishScriptLoad();
    await ready;

    const pendingTransactionId = "e6cfa4a3-03e2-4c0c-8301-fa973760e675";
    window.localStorage.setItem(
      `swv:google-ads:v1:pending-purchase:${pendingTransactionId}`,
      JSON.stringify({
        transactionId: pendingTransactionId,
        value: 149,
        currency: "EUR",
        createdAt: Date.now(),
      }),
    );
    document.cookie = "_gcl_aw=tracking-cookie; Path=/";
    setConsent(false);
    await expect(syncGoogleAdsConsent({ marketing: false })).resolves.toBe(
      false,
    );
    await expect(
      trackGoogleAdsPurchase({
        transactionId: "e6cfa4a3-03e2-4c0c-8301-fa973760e673",
        value: 149,
        currency: "EUR",
      }),
    ).resolves.toBe(false);

    expect(commands()).toContainEqual([
      "consent",
      "update",
      {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "denied",
      },
    ]);
    expect(document.cookie).not.toContain("_gcl_aw=");
    expect(
      window.localStorage.getItem(
        `swv:google-ads:v1:pending-purchase:${pendingTransactionId}`,
      ),
    ).toBeNull();
    expect(
      commands().filter(
        (command) => command[0] === "event" && command[1] === "conversion",
      ),
    ).toHaveLength(0);
  });
});
