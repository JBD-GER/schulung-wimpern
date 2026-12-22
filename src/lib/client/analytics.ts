"use client";

import { track } from "@vercel/analytics";
import {
  cookieConsentVersion,
  readBrowserPrivacyConsent,
  readFunnelConsent,
} from "@/lib/privacy-consent";

const STORAGE_KEY = "swv:analytics:visit";
type BookingSource = "navigation" | "detail" | "price";
type Demo = "lash" | "mia";

// Keep existing event totals (including retries and diagnostics). A link only
// describes an earlier observation in this tab, never an identified order.
const legacySteps = {
  checkout_cta_clicked: ["lash_offer_reached", "mia_offer_reached"],
  checkout_identity_completed: ["checkout_opened"],
  checkout_billing_completed: ["checkout_identity_completed"],
  checkout_payment_form_opened: ["checkout_billing_completed"],
  checkout_payment_methods_load_error: ["checkout_payment_form_opened"],
  checkout_payment_submitted: ["checkout_payment_ready"],
  checkout_payment_error: ["checkout_payment_ready"],
  checkout_cancelled: ["checkout_payment_form_opened"],
  checkout_confirmation_delayed: ["checkout_payment_submitted"],
  checkout_payment_failed: ["checkout_payment_submitted"],
  checkout_payment_confirmed: ["checkout_payment_submitted"],
} as const;

const predecessors = {
  ...legacySteps,
  lash_started: [],
  lash_completed: ["lash_started"],
  lash_offer_reached: ["lash_completed"],
  mia_started: [],
  mia_completed: ["mia_started"],
  mia_offer_reached: ["mia_completed"],
  checkout_opened: ["lash_offer_reached", "mia_offer_reached"],
  checkout_payment_ready: ["checkout_billing_completed"],
  course_inquiry_received: [],
} as const;
type Step = keyof typeof predecessors;
type Visit = {
  version: string;
  entry: "home" | "detail" | "unknown";
  source: BookingSource | "unknown";
  seen: Step[];
};

// undefined permits a first read after reload. null forbids restoring a
// revoked visit even if the browser temporarily blocked its removal.
let memory: Visit | null | undefined;

function isStep(name: unknown): name is Step {
  return typeof name === "string" && Object.hasOwn(predecessors, name);
}

function isSource(value: unknown): value is BookingSource {
  return value === "navigation" || value === "detail" || value === "price";
}

export function resetAnalyticsVisit(): void {
  memory = null;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // The browser may deny access even when deleting a marker.
  }
  if (readBrowserPrivacyConsent(cookieConsentVersion())?.analytics) return;
  try {
    // Vercel may still be waiting for its script. Keep its beforeSend hook.
    const queue = window.vaq;
    if (!queue) return;
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i]?.[0] === "event") queue.splice(i, 1);
    }
  } catch {
    // A blocked SDK must never interfere with a consent update.
  }
}

function restore(version: string): Visit | undefined {
  if (memory !== undefined)
    return memory?.version === version ? memory : undefined;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const record = JSON.parse(raw);
    if (
      record?.version === version &&
      ["home", "detail", "unknown"].includes(record.entry) &&
      (record.source === "unknown" || isSource(record.source)) &&
      Array.isArray(record.seen) &&
      record.seen.length <= Object.keys(predecessors).length &&
      record.seen.every(isStep)
    ) {
      return {
        version,
        entry: record.entry,
        source: record.source,
        seen: record.seen,
      };
    }
  } catch {
    // A malformed or inaccessible visit supplies no attribution.
  }
}

function save(visit: Visit): void {
  memory = visit;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(visit));
  } catch {
    // Retain the in-memory categories until the document is unloaded.
  }
}

function currentVisit(pathname?: string): Visit | null {
  const consent = readFunnelConsent();
  if (!consent?.analytics) {
    resetAnalyticsVisit();
    return null;
  }
  return (
    restore(consent.version) ?? {
      version: consent.version,
      entry:
        pathname === "/"
          ? "home"
          : pathname === "/weiterbildung"
            ? "detail"
            : "unknown",
      source: "unknown",
      seen: [],
    }
  );
}

export function analyticsEntry(pathname: string): void {
  const visit = currentVisit(pathname);
  if (visit) save(visit);
}

function demoPath({ entry, seen }: Visit) {
  const lash = seen.includes("lash_started");
  const mia = seen.includes("mia_started");
  // A partial observation after consent or a storage reset is not evidence
  // that this visitor booked without trying a lesson.
  if (
    (!lash &&
      (seen.includes("lash_completed") ||
        seen.includes("lash_offer_reached"))) ||
    (!mia &&
      (seen.includes("mia_completed") || seen.includes("mia_offer_reached")))
  )
    return "unknown";
  if (lash && mia) return "both";
  if (lash) return "lash";
  if (mia) return "mia";
  return entry === "unknown" ? "unknown" : "none";
}

function record(step: Step, source?: BookingSource): void {
  try {
    const visit = currentVisit();
    if (!visit) {
      if (
        Object.hasOwn(legacySteps, step) &&
        readBrowserPrivacyConsent(cookieConsentVersion())?.analytics
      )
        track(step);
      return;
    }
    // Only a completed navigation can attribute subsequent checkout steps.
    if (step === "checkout_opened" && source) visit.source = source;
    const repeat = visit.seen.includes(step);
    if (!repeat) visit.seen.push(step);
    save(visit);
    if (repeat && !Object.hasOwn(legacySteps, step)) return;
    const linked = predecessors[step].some((previous) =>
      visit.seen.includes(previous),
    );
    const origin =
      source ?? (step.startsWith("checkout_") ? visit.source : "unknown");
    // Two bounded properties work even on plans with a two-property cap.
    track(step, {
      path: `${visit.entry}/${demoPath(visit)}`,
      via: `${origin}/${repeat ? "repeat" : linked ? "linked" : "unlinked"}`,
    });
  } catch {
    // Statistics must never block a lesson, inquiry, checkout or payment.
  }
}

export function demoAnalytics(
  demo: Demo,
  stage: "started" | "complete" | "offer",
): void {
  if (demo !== "lash" && demo !== "mia") return;
  if (stage === "started") record(`${demo}_started`);
  if (stage === "complete") record(`${demo}_completed`);
  if (stage === "offer") record(`${demo}_offer_reached`);
}

export function bookingAnalytics(
  source: BookingSource,
  stage: "click" | "open",
): void {
  if (!isSource(source)) return;
  if (stage === "click") record("checkout_cta_clicked", source);
  if (stage === "open") record("checkout_opened", source);
}

export function trackEvent(name: string): void {
  if (isStep(name)) record(name);
}
