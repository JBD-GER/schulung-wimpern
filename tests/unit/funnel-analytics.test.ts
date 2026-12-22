import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  DEFAULT_COOKIE_CONSENT_VERSION,
  serializePrivacyConsent,
} from "@/lib/privacy-consent";

const track = vi.hoisted(() => vi.fn());
vi.mock("@vercel/analytics", () => ({ track }));

let stats: typeof import("@/lib/client/analytics");
const key = "swv:analytics:visit";
const version = DEFAULT_COOKIE_CONSENT_VERSION;

function choose(
  analytics: boolean,
  marketing = false,
  age = 0,
  selection = version,
) {
  const consent = serializePrivacyConsent({
    necessary: true,
    analytics,
    marketing,
    version: selection,
    updatedAt: new Date(Date.now() - age).toISOString(),
  });
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(consent)}; Path=/`;
}

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_COOKIE_CONSENT_VERSION", version);
  stats = await import("@/lib/client/analytics");
  choose(true);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  track.mockReset();
  document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  sessionStorage.clear();
  delete window.vaq;
});

describe("Tabbezogene Statistik ohne Nutzerkennungen", () => {
  it("behält den Einstieg, trennt beide Proben und ordnet nur erreichte Ziele zu", async () => {
    stats.analyticsEntry("/");
    stats.demoAnalytics("lash", "started");
    stats.demoAnalytics("lash", "complete");
    stats.demoAnalytics("lash", "offer");
    stats.analyticsEntry("/weiterbildung");
    stats.demoAnalytics("mia", "started");
    stats.demoAnalytics("mia", "complete");
    stats.demoAnalytics("mia", "offer");
    stats.bookingAnalytics("price", "click");
    stats.bookingAnalytics("price", "open");
    expect(track.mock.calls).toEqual([
      ["lash_started", { path: "home/lash", via: "unknown/unlinked" }],
      ["lash_completed", { path: "home/lash", via: "unknown/linked" }],
      ["lash_offer_reached", { path: "home/lash", via: "unknown/linked" }],
      ["mia_started", { path: "home/both", via: "unknown/unlinked" }],
      ["mia_completed", { path: "home/both", via: "unknown/linked" }],
      ["mia_offer_reached", { path: "home/both", via: "unknown/linked" }],
      ["checkout_cta_clicked", { path: "home/both", via: "price/linked" }],
      ["checkout_opened", { path: "home/both", via: "price/linked" }],
    ]);

    vi.resetModules();
    const reloaded = await import("@/lib/client/analytics");
    reloaded.analyticsEntry("/checkout");
    reloaded.demoAnalytics("mia", "complete");
    reloaded.demoAnalytics("lash", "offer");
    expect(track).toHaveBeenCalledTimes(8);
    for (const step of [
      "checkout_identity_completed",
      "checkout_billing_completed",
      "checkout_payment_form_opened",
      "checkout_payment_methods_load_error",
      "checkout_payment_ready",
      "checkout_payment_submitted",
      "checkout_payment_confirmed",
    ]) {
      reloaded.trackEvent(step);
      expect(track).toHaveBeenLastCalledWith(step, {
        path: "home/both",
        via: "price/linked",
      });
    }
    reloaded.trackEvent("checkout_payment_ready");
    expect(track).toHaveBeenCalledTimes(15);
    reloaded.trackEvent("checkout_payment_form_opened");
    expect(track).toHaveBeenLastCalledWith("checkout_payment_form_opened", {
      path: "home/both",
      via: "price/repeat",
    });
  });

  it("trennt Buchung ohne Probe, fehlende Zuordnung und Kursanfragen", () => {
    stats.analyticsEntry("/weiterbildung");
    stats.bookingAnalytics("navigation", "click");
    stats.trackEvent("checkout_identity_completed");
    expect(track.mock.calls).toEqual([
      [
        "checkout_cta_clicked",
        { path: "detail/none", via: "navigation/unlinked" },
      ],
      [
        "checkout_identity_completed",
        { path: "detail/none", via: "unknown/unlinked" },
      ],
    ]);
    stats.resetAnalyticsVisit();
    stats.analyticsEntry("/checkout");
    stats.trackEvent("checkout_payment_confirmed");
    expect(track).toHaveBeenLastCalledWith("checkout_payment_confirmed", {
      path: "unknown/unknown",
      via: "unknown/unlinked",
    });
    stats.trackEvent("course_inquiry_received");
    expect(track).toHaveBeenLastCalledWith("course_inquiry_received", {
      path: "unknown/unknown",
      via: "unknown/unlinked",
    });
  });

  it.each([false, true])(
    "misst ohne Statistik-Opt-in nichts (Marketing %s) und holt nichts nach",
    (marketing) => {
      choose(false, marketing);
      stats.analyticsEntry("/");
      stats.demoAnalytics("mia", "started");
      stats.trackEvent("checkout_payment_submitted");
      expect(sessionStorage.getItem(key)).toBeNull();
      expect(track).not.toHaveBeenCalled();
      choose(true, marketing);
      stats.analyticsEntry("");
      stats.demoAnalytics("mia", "complete");
      expect(track.mock.calls).toEqual([
        ["mia_completed", { path: "unknown/unknown", via: "unknown/unlinked" }],
      ]);
    },
  );

  it("löscht bei Ablauf und Widerruf auch wartende Ereignisse, ohne Ads zu ändern", () => {
    stats.analyticsEntry("/weiterbildung");
    stats.demoAnalytics("mia", "started");
    expect(track).toHaveBeenCalledWith("mia_started", {
      path: "detail/mia",
      via: "unknown/unlinked",
    });
    window.vaq = [["beforeSend"], ["event", { name: "mia_started" }]];
    sessionStorage.setItem("swv:google-ads:marker", "1");
    choose(true, true, CONSENT_MAX_AGE_SECONDS * 1000);
    stats.trackEvent("checkout_payment_ready");
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(window.vaq).toEqual([["beforeSend"]]);
    choose(true, true);
    stats.analyticsEntry("/");
    choose(false, true);
    stats.resetAnalyticsVisit();
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(sessionStorage.getItem("swv:google-ads:marker")).toBe("1");
    expect(track).toHaveBeenCalledTimes(1);
  });

  it("ignoriert ungültige Auswahlen und hängt bei alter Konfiguration nichts an Bestandsereignisse", () => {
    const legacy = "cookies-2026-12-18";
    choose(true, false, 0, legacy);
    stats.trackEvent("checkout_payment_submitted");
    expect(track).not.toHaveBeenCalled();
    vi.stubEnv("NEXT_PUBLIC_COOKIE_CONSENT_VERSION", legacy);
    stats.analyticsEntry("/");
    stats.demoAnalytics("lash", "complete");
    stats.trackEvent("checkout_payment_ready");
    stats.trackEvent("checkout_payment_submitted");
    expect(track.mock.calls).toEqual([["checkout_payment_submitted"]]);
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("verwirft fremde Werte aus Speicher, URL und Ereignisnamen", () => {
    const privateText = "hidden@example.test";
    sessionStorage.setItem(
      key,
      JSON.stringify({
        version,
        entry: "home",
        source: privateText,
        seen: ["checkout_payment_submitted"],
      }),
    );
    stats.analyticsEntry("/weiterbildung?email=" + privateText);
    stats.trackEvent(privateText);
    stats.trackEvent("constructor");
    stats.demoAnalytics(privateText as "lash", "started");
    stats.bookingAnalytics(privateText as "navigation", "click");
    stats.trackEvent("checkout_payment_confirmed");
    expect(track.mock.calls).toEqual([
      [
        "checkout_payment_confirmed",
        { path: "unknown/unknown", via: "unknown/unlinked" },
      ],
    ]);
    expect(sessionStorage.getItem(key)).not.toContain(privateText);
  });

  it("arbeitet flüchtig weiter, wenn Speicher oder Statistik blockiert sind", () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new DOMException("blocked");
    });
    track.mockImplementationOnce(() => {
      throw new Error("blocked");
    });
    stats.analyticsEntry("/weiterbildung");
    stats.demoAnalytics("mia", "started");
    stats.demoAnalytics("mia", "started");
    stats.bookingAnalytics("detail", "open");
    stats.trackEvent("checkout_identity_completed");
    expect(track).toHaveBeenCalledTimes(3);
    expect(track).toHaveBeenLastCalledWith("checkout_identity_completed", {
      path: "detail/mia",
      via: "detail/linked",
    });
    stats.resetAnalyticsVisit();
  });

  it("verwendet bei vorübergehend blockierter Löschung keine widerrufenen Zuordnungen", () => {
    stats.analyticsEntry("/");
    stats.demoAnalytics("lash", "started");
    const storage = vi
      .spyOn(window, "sessionStorage", "get")
      .mockImplementation(() => {
        throw new DOMException("blocked");
      });
    choose(false);
    stats.resetAnalyticsVisit();
    storage.mockRestore();
    choose(true);
    stats.analyticsEntry("");
    stats.trackEvent("checkout_payment_confirmed");
    expect(track).toHaveBeenLastCalledWith("checkout_payment_confirmed", {
      path: "unknown/unknown",
      via: "unknown/unlinked",
    });
  });
});
