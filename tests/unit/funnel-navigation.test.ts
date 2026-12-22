import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelFunnelNavigation,
  checkFunnelDestination,
  checkoutOpened,
  listenForFunnelNavigation,
} from "@/lib/client/funnel";
import { bookingAnalytics, demoAnalytics } from "@/lib/client/analytics";
import {
  canMeasureFunnelAds,
  trackGoogleAdsFunnel,
} from "@/lib/client/google-ads";
import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  DEFAULT_COOKIE_CONSENT_VERSION,
  serializePrivacyConsent,
} from "@/lib/privacy-consent";

vi.mock("@/lib/client/analytics", () => ({
  bookingAnalytics: vi.fn(),
  demoAnalytics: vi.fn(),
  trackEvent: vi.fn(),
}));
vi.mock("@/lib/client/google-ads", () => ({
  canMeasureFunnelAds: vi.fn(() => true),
  trackGoogleAdsFunnel: vi.fn(),
}));

const offer = "/weiterbildung#buchen";
const version = DEFAULT_COOKIE_CONSENT_VERSION;
let stop: () => void;

function choose(
  analytics = true,
  marketing = true,
  selection = version,
  age = 0,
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

function navigate(url: string) {
  history.replaceState(null, "", url);
  checkFunnelDestination(location.pathname);
}

function link(href: string, data: Record<string, string> = {}) {
  const anchor = document.createElement("a");
  anchor.href = href;
  Object.assign(anchor.dataset, data);
  anchor.append(document.createElement("span"));
  // Like Next Link, take over navigation after the capture phase.
  anchor.addEventListener("click", (event) => event.preventDefault());
  document.body.append(anchor);
  return anchor;
}

function click(anchor: HTMLAnchorElement, options: MouseEventInit = {}) {
  anchor.firstElementChild!.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, ...options }),
  );
}

function showOffer() {
  navigate(offer);
  document.getElementById("buchen")?.remove();
  const section = document.createElement("section");
  section.id = "buchen";
  document.body.append(section);
  const bounds = vi.spyOn(section, "getBoundingClientRect");
  bounds.mockReturnValue(new DOMRect(0, 100, 320, 400));
  return bounds;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_COOKIE_CONSENT_VERSION", version);
  navigate("/");
  choose();
  stop = listenForFunnelNavigation();
});

afterEach(() => {
  stop();
  document.body.replaceChildren();
  document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  history.replaceState(null, "", "/");
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("Übergänge aus der öffentlichen Probe und in die Buchung", () => {
  it.each([
    ["/", "lash"],
    ["/weiterbildung", "mia"],
  ])(
    "erfasst auf %s nur den tatsächlich erreichten Preisbereich und verbraucht den Klick",
    (from, demo) => {
      navigate(from);
      click(link(offer, { funnelOffer: demo }));
      navigate(offer);
      vi.advanceTimersByTime(32);
      const bounds = showOffer();
      bounds.mockReturnValueOnce(new DOMRect(0, innerHeight, 320, 400));
      vi.advanceTimersByTime(16);
      expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
      expect(demoAnalytics).not.toHaveBeenCalled();
      vi.advanceTimersByTime(100);
      expect(trackGoogleAdsFunnel).toHaveBeenCalledExactlyOnceWith(
        "swv_demo_offer",
      );
      expect(demoAnalytics).toHaveBeenCalledExactlyOnceWith(demo, "offer");
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it("trennt Klick und nutzbaren Checkout und verbraucht den Vermerk genau einmal", () => {
    click(link("/checkout", { funnelCheckout: "detail" }));
    navigate("/checkout");
    expect(bookingAnalytics).toHaveBeenCalledExactlyOnceWith("detail", "click");
    expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
    checkoutOpened();
    checkoutOpened();
    expect(trackGoogleAdsFunnel).toHaveBeenCalledExactlyOnceWith(
      "swv_checkout_open",
    );
    expect(vi.mocked(bookingAnalytics).mock.calls).toEqual([
      ["detail", "click"],
      ["detail", "open"],
    ]);
  });

  it("ignoriert direkte Aufrufe, andere Preislinks, falsche Ziele und die Aufgabenvorschau", () => {
    showOffer();
    vi.advanceTimersByTime(32);
    navigate("/checkout");
    checkoutOpened();
    navigate("/aufgaben");
    click(link(offer, { funnelOffer: "mia" }));
    navigate(offer);
    vi.advanceTimersByTime(32);
    for (const other of [
      link(offer),
      link("#buchen"),
      link(offer, { funnelOffer: "other" }),
      link("/weiterbildung#inhalte", { funnelOffer: "lash" }),
    ]) {
      click(other);
      vi.advanceTimersByTime(32);
    }
    for (const other of [
      link("/checkout"),
      link("/checkout", { funnelCheckout: "other" }),
      link("/checkout?resume=payment", { funnelCheckout: "price" }),
      link("https://example.test/checkout", { funnelCheckout: "navigation" }),
    ]) {
      click(other);
      navigate("/checkout");
      checkoutOpened();
    }
    expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
    expect(demoAnalytics).not.toHaveBeenCalled();
    expect(bookingAnalytics).not.toHaveBeenCalled();
  });

  it("ignoriert inaktive Demos, modifizierte Klicks, Downloads und neue Tabs", () => {
    const hidden = document.createElement("div");
    hidden.hidden = true;
    document.body.append(hidden);
    const demo = link(offer, { funnelOffer: "lash" });
    hidden.append(demo);
    click(demo);
    showOffer();
    vi.advanceTimersByTime(32);
    const book = link("/checkout", { funnelCheckout: "navigation" });
    click(book, { ctrlKey: true });
    click(book, { metaKey: true });
    click(book, { button: 1 });
    book.target = "_blank";
    click(book);
    book.target = "_self";
    book.download = "";
    click(book);
    navigate("/checkout");
    checkoutOpened();
    expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
    expect(bookingAnalytics).not.toHaveBeenCalled();
    expect(demoAnalytics).not.toHaveBeenCalled();
  });

  it.each(["pagehide", "popstate", "error", "unhandledrejection"])(
    "verwirft den Vermerk bei %s",
    (event) => {
      click(link(offer, { funnelOffer: "lash" }));
      window.dispatchEvent(new Event(event));
      showOffer();
      vi.advanceTimersByTime(32);
      expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
      expect(demoAnalytics).not.toHaveBeenCalled();
    },
  );

  it("verwirft beide Vermerke bei Zeitablauf, Abbruch und zwischenzeitlicher Navigation", () => {
    for (const interrupt of [
      () => vi.advanceTimersByTime(15_000),
      // Sleeping tabs may receive a navigation before their timer has run.
      () => vi.setSystemTime(Date.now() + 16_000),
      () => navigate("/kontakt"),
      () => window.dispatchEvent(new Event("hashchange")),
      () => click(link("/fragen")),
      cancelFunnelNavigation,
    ]) {
      navigate("/");
      click(link(offer, { funnelOffer: "mia" }));
      interrupt();
      showOffer();
      vi.advanceTimersByTime(32);
      click(link("/checkout", { funnelCheckout: "navigation" }));
      interrupt();
      navigate("/checkout");
      checkoutOpened();
    }
    expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
    expect(demoAnalytics).not.toHaveBeenCalled();
    expect(bookingAnalytics).not.toHaveBeenCalledWith("navigation", "open");
  });

  it("ordnet konkurrierende Klicks dem letzten Ziel zu und verwirft Wiederaufnahmen", () => {
    click(link(offer, { funnelOffer: "lash" }));
    click(link("/checkout", { funnelCheckout: "detail" }));
    click(link("/checkout", { funnelCheckout: "price" }));
    navigate("/checkout");
    checkoutOpened();
    expect(bookingAnalytics).toHaveBeenLastCalledWith("price", "open");
    navigate("/");
    click(link("/checkout", { funnelCheckout: "navigation" }));
    navigate("/checkout?resume=payment");
    checkoutOpened();
    navigate("/checkout");
    checkoutOpened();
    expect(trackGoogleAdsFunnel).toHaveBeenCalledExactlyOnceWith(
      "swv_checkout_open",
    );
    expect(demoAnalytics).not.toHaveBeenCalled();
    expect(bookingAnalytics).not.toHaveBeenCalledWith("navigation", "open");
  });

  it("holt Klicks ohne gültige Einwilligung nach einer Zustimmung nicht nach", () => {
    choose(false, false);
    click(link(offer, { funnelOffer: "mia" }));
    choose();
    showOffer();
    vi.advanceTimersByTime(32);
    choose(true, true, "cookies-2026-12-18");
    click(link("/checkout", { funnelCheckout: "price" }));
    choose();
    navigate("/checkout");
    checkoutOpened();
    expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
    expect(demoAnalytics).not.toHaveBeenCalled();
    expect(bookingAnalytics).not.toHaveBeenCalled();
  });

  it("prüft die gespeicherte Entscheidung erneut bei Änderung, Widerruf, Ablauf und Versionswechsel", () => {
    for (const change of [
      () => choose(),
      () => choose(false, false),
      () => choose(true, true, version, CONSENT_MAX_AGE_SECONDS * 1000),
      () => choose(true, true, "cookies-2026-12-18"),
    ]) {
      navigate("/");
      choose();
      click(link("/checkout", { funnelCheckout: "price" }));
      vi.advanceTimersByTime(1);
      change();
      navigate("/checkout");
      checkoutOpened();
    }
    expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
    expect(bookingAnalytics).not.toHaveBeenCalledWith("price", "open");
  });

  it("behält die Statistik bei fehlender Ads-Hostfreigabe getrennt", () => {
    vi.mocked(canMeasureFunnelAds).mockReturnValueOnce(false);
    click(link(offer, { funnelOffer: "mia" }));
    showOffer();
    vi.advanceTimersByTime(32);
    expect(trackGoogleAdsFunnel).not.toHaveBeenCalled();
    expect(demoAnalytics).toHaveBeenCalledExactlyOnceWith("mia", "offer");
  });
});
