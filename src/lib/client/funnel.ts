"use client";

import { bookingAnalytics, demoAnalytics, trackEvent } from "./analytics";
import { canMeasureFunnelAds, trackGoogleAdsFunnel } from "./google-ads";
import { readFunnelConsent } from "@/lib/privacy-consent";

type Demo = "lash" | "mia";
type Source = "navigation" | "detail" | "price";
type Intent = {
  updatedAt: string;
  analytics: boolean;
  ads: boolean;
  expires: number;
} & ({ offer: Demo } | { checkout: Source });

// Next Link navigates within this document. Do not persist a click across a
// reload, a pasted URL, a new tab or any full-page navigation.
let pending: Intent | null = null;
let timeout: number | undefined;
let frame: number | undefined;

export function cancelFunnelNavigation() {
  pending = null;
  if (timeout !== undefined) window.clearTimeout(timeout);
  if (frame !== undefined) window.cancelAnimationFrame(frame);
  timeout = frame = undefined;
}

function consume() {
  const intent = pending;
  cancelFunnelNavigation();
  const consent = readFunnelConsent();
  if (
    !intent ||
    Date.now() >= intent.expires ||
    !consent ||
    consent.updatedAt !== intent.updatedAt
  )
    return;
  if ("checkout" in intent) {
    if (intent.ads) trackGoogleAdsFunnel("swv_checkout_open");
    if (intent.analytics) bookingAnalytics(intent.checkout, "open");
  } else {
    if (intent.ads) trackGoogleAdsFunnel("swv_demo_offer");
    if (intent.analytics) demoAnalytics(intent.offer, "offer");
  }
}

export function checkoutOpened() {
  if (!pending || !("checkout" in pending)) return;
  if (location.pathname !== "/checkout" || location.search || location.hash) {
    cancelFunnelNavigation();
    return;
  }
  consume();
}

// A same-page Next hash change need not fire hashchange or usePathname.
// Wait only while there is an active offer click and require the actual
// price section to have reached the viewport, including after streaming.
function checkOffer() {
  if (!pending || !("offer" in pending)) return;
  if (location.pathname === "/weiterbildung" && location.hash === "#buchen") {
    const rect = document.getElementById("buchen")?.getBoundingClientRect();
    if (rect && rect.bottom > 0 && rect.top < window.innerHeight) {
      consume();
      return;
    }
  }
  frame = window.requestAnimationFrame(checkOffer);
}

function onClick(event: MouseEvent) {
  const link =
    event.target instanceof Element ? event.target.closest("a") : null;
  if (
    !link ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    (link.target && link.target !== "_self") ||
    link.hasAttribute("download")
  )
    return;
  cancelFunnelNavigation();
  if (
    link.origin !== location.origin ||
    link.closest('[hidden],[inert],[aria-hidden="true"]')
  )
    return;

  const offer = link.dataset.funnelOffer;
  const checkout = link.dataset.funnelCheckout;
  const consent = readFunnelConsent();
  if (!consent) {
    // The former notice covers the plain CTA count, without attribution.
    if (link.getAttribute("href") === "/checkout")
      trackEvent("checkout_cta_clicked");
    return;
  }
  if (!consent.analytics && !consent.marketing) return;
  const flags = {
    analytics: consent.analytics,
    ads: consent.marketing && canMeasureFunnelAds(),
    updatedAt: consent.updatedAt,
    expires: Date.now() + 15_000,
  };
  if (!flags.analytics && !flags.ads) return;
  if (
    (offer === "lash" || offer === "mia") &&
    (location.pathname === "/" || location.pathname === "/weiterbildung") &&
    link.getAttribute("href") === "/weiterbildung#buchen"
  ) {
    pending = { ...flags, offer };
    frame = window.requestAnimationFrame(checkOffer);
  } else if (
    (checkout === "navigation" ||
      checkout === "price" ||
      checkout === "detail") &&
    link.getAttribute("href") === "/checkout"
  ) {
    pending = { ...flags, checkout };
    if (flags.analytics) bookingAnalytics(checkout, "click");
  } else return;
  timeout = window.setTimeout(cancelFunnelNavigation, 15_000);
}

export function checkFunnelDestination(pathname: string) {
  if (
    pending &&
    pathname !== ("offer" in pending ? "/weiterbildung" : "/checkout")
  )
    cancelFunnelNavigation();
}

function onHashChange() {
  if (
    pending &&
    !(
      "offer" in pending &&
      location.pathname === "/weiterbildung" &&
      location.hash === "#buchen"
    )
  )
    cancelFunnelNavigation();
}

export function listenForFunnelNavigation() {
  window.addEventListener("hashchange", onHashChange);
  document.addEventListener("click", onClick, true);
  const cancelEvents = ["pagehide", "popstate", "error", "unhandledrejection"];
  for (const name of cancelEvents)
    window.addEventListener(name, cancelFunnelNavigation);
  return () => {
    window.removeEventListener("hashchange", onHashChange);
    document.removeEventListener("click", onClick, true);
    for (const name of cancelEvents)
      window.removeEventListener(name, cancelFunnelNavigation);
    cancelFunnelNavigation();
  };
}

export function demoStarted(demo: Demo) {
  demoAnalytics(demo, "started");
}

export function demoCompleted(demo: Demo) {
  trackGoogleAdsFunnel(
    demo === "lash" ? "swv_lash_complete" : "swv_mia_complete",
  );
  demoAnalytics(demo, "complete");
}

export function funnelStep(
  action:
    | "swv_identity_complete"
    | "swv_billing_complete"
    | "swv_payment_ready"
    | "swv_course_inquiry",
) {
  trackGoogleAdsFunnel(action);
  // Identity and billing already have dedicated checkout analytics events.
  if (action === "swv_payment_ready") trackEvent("checkout_payment_ready");
  if (action === "swv_course_inquiry") trackEvent("course_inquiry_received");
}
