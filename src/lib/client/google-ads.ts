"use client";

import {
  cookieConsentVersion,
  readBrowserPrivacyConsent,
  readFunnelConsent,
  type PrivacyConsent,
} from "@/lib/privacy-consent";

export const GOOGLE_ADS_CONVERSION_ID = "17687107752";
export const GOOGLE_ADS_TAG_ID = `AW-${GOOGLE_ADS_CONVERSION_ID}`;
export const GOOGLE_ADS_BEGIN_CHECKOUT_LABEL = "mBgxCKulnM8dEKix7_FB";
export const GOOGLE_ADS_PURCHASE_LABEL = "CYkbCMihnM8dEKix7_FB";
export const GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION = `${GOOGLE_ADS_TAG_ID}/${GOOGLE_ADS_BEGIN_CHECKOUT_LABEL}`;
export const GOOGLE_ADS_PURCHASE_DESTINATION = `${GOOGLE_ADS_TAG_ID}/${GOOGLE_ADS_PURCHASE_LABEL}`;

const GOOGLE_ADS_SCRIPT_ID = "swv-google-ads-tag";
// Explicitly name the same default queue so browsers request the new tag
// configuration instead of reusing the cached one with automatic form capture.
const GOOGLE_ADS_SCRIPT_URL = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE_ADS_TAG_ID)}&l=dataLayer`;
const GOOGLE_ADS_SCRIPT_LOAD_TIMEOUT_MILLISECONDS = 8_000;
const GOOGLE_ADS_EVENT_TIMEOUT_MILLISECONDS = 2_000;
const GOOGLE_ADS_EVENT_ACK_TIMEOUT_MILLISECONDS =
  GOOGLE_ADS_SCRIPT_LOAD_TIMEOUT_MILLISECONDS +
  GOOGLE_ADS_EVENT_TIMEOUT_MILLISECONDS +
  250;
// v1 marked commands as sent even though its non-standard dataLayer payload
// was ignored by gtag.js. A new namespace lets those conversions be retried.
const DEDUPE_PREFIX = "swv:google-ads:v2:";
// v1 retries contain gross amounts with no trustworthy net value. Discard
// those records, but keep the existing v2 markers for acknowledged purchases.
const LEGACY_PENDING_PREFIX = "swv:google-ads:v1:pending-purchase:";
const MAX_PENDING_AGE = {
  "begin-checkout": 48 * 60 * 60 * 1_000,
  purchase: 90 * 24 * 60 * 60 * 1_000,
} as const;
type ConversionKind = keyof typeof MAX_PENDING_AGE;
const RETRY_DELAYS_MILLISECONDS = [15_000, 60_000, 5 * 60_000] as const;

type GoogleTagFunction = (...args: unknown[]) => void;
type GoogleAdsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: GoogleTagFunction;
};

type ConversionBase = {
  value: number;
  currency: string;
  eventCallback?: () => void;
};

export type GoogleAdsBeginCheckout = ConversionBase & {
  conversionId: string;
};

export type GoogleAdsPurchase = ConversionBase & {
  transactionId: string;
};

type PendingConversion = Omit<ConversionBase, "eventCallback"> & {
  kind: ConversionKind;
  reference: string;
  createdAt: number;
};

type PreparedGoogleAdsTag = {
  tag: GoogleTagFunction;
  scriptReady: Promise<boolean>;
};

const deniedConsent = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied",
} as const;

const conversionConsent = {
  ad_storage: "granted",
  // Required for click attribution. Automatic form interactions and user-
  // provided data must remain disabled in the linked Google tag (docs/PRIVACY).
  ad_user_data: "granted",
  // Conversion measurement does not require remarketing or personalized ads.
  ad_personalization: "denied",
  // The separate statistics switch only controls Vercel Web Analytics.
  analytics_storage: "denied",
} as const;

let consentDefaultsQueued = false;
let googleAdsConfigured = false;
let googleAdsInitialized = false;
let consentGranted: boolean | null = null;
let scriptLoadPromise: Promise<boolean> | null = null;
let cancelScriptLoad: (() => void) | null = null;
let retryTimer: number | null = null;
let retryAttempt = 0;
const inFlightConversions = new Set<string>();
const memoryDedupe = new Set<string>();

function browserWindow(): GoogleAdsWindow | null {
  return typeof window === "undefined" ? null : (window as GoogleAdsWindow);
}

function configuredConsent(): PrivacyConsent | null {
  return readBrowserPrivacyConsent(cookieConsentVersion());
}

export function hasGoogleAdsConsent(): boolean {
  return configuredConsent()?.marketing === true;
}

export function isGoogleAdsTrackingHost(): boolean {
  const browser = browserWindow();
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!browser || !configuredSiteUrl) return false;

  try {
    return new URL(configuredSiteUrl).origin === browser.location.origin;
  } catch {
    return false;
  }
}

function gtag(): GoogleTagFunction | null {
  const browser = browserWindow();
  if (!browser) return null;

  const dataLayer = (browser.dataLayer ??= []);
  // gtag.js commands must be queued as the native `arguments` object from a
  // classic function. A rest-parameter array looks equivalent in tests but is
  // ignored by the real Google tag runtime.
  browser.gtag ??= function googleTag() {
    // eslint-disable-next-line prefer-rest-params -- gtag.js requires this exact queue shape.
    dataLayer.push(arguments);
  };
  return browser.gtag;
}

function queueConsentDefaults(tag: GoogleTagFunction): void {
  if (consentDefaultsQueued) return;
  tag("consent", "default", deniedConsent);
  consentDefaultsQueued = true;
}

// Only retain click attribution on initialization. Never copy arbitrary
// query strings, hashes, dynamic paths or referring URLs into event data.
function measurementPage(landing = false) {
  const safePaths = [
    "/",
    "/weiterbildung",
    "/checkout",
    "/kontakt",
    "/zahlung-erfolgreich",
  ];
  const url = new URL(
    safePaths.includes(location.pathname) ? location.pathname : "/",
    location.origin,
  );
  if (landing) {
    const params = new URLSearchParams(location.search);
    for (const key of ["gclid", "gbraid", "wbraid"]) {
      const value = params.get(key);
      if (value && /^[A-Za-z0-9_-]{1,512}$/.test(value))
        url.searchParams.set(key, value);
    }
  }
  return { page_location: url.href, page_referrer: "" };
}

function queueGoogleAdsConfiguration(tag: GoogleTagFunction): void {
  if (googleAdsConfigured) return;
  if (!googleAdsInitialized) {
    tag("js", new Date());
    googleAdsInitialized = true;
  }
  tag("config", GOOGLE_ADS_TAG_ID, {
    allow_ad_personalization_signals: false,
    allow_google_signals: false,
    send_page_view: false,
    ...measurementPage(true),
  });
  googleAdsConfigured = true;
}

function loadGoogleAdsScript(): Promise<boolean> {
  // Keep the consent queue inspectable locally without sending test traffic.
  if (process.env.NODE_ENV === "development") return Promise.resolve(false);
  const browser = browserWindow();
  if (!browser || typeof document === "undefined") {
    return Promise.resolve(false);
  }
  if (scriptLoadPromise) return scriptLoadPromise;

  const existing = document.getElementById(
    GOOGLE_ADS_SCRIPT_ID,
  ) as HTMLScriptElement | null;
  if (existing?.dataset.loaded === "true") return Promise.resolve(true);

  scriptLoadPromise = new Promise<boolean>((resolve) => {
    const script = existing ?? document.createElement("script");
    let settled = false;

    const finish = (loaded: boolean) => {
      if (settled) return;
      settled = true;
      cancelScriptLoad = null;
      window.clearTimeout(timeout);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
      if (loaded) {
        script.dataset.loaded = "true";
      } else {
        scriptLoadPromise = null;
        // A later script would otherwise drain both the old command and its retry.
        discardUnloadedConversions();
        script.remove();
      }
      resolve(loaded);
    };
    const onLoad = () => finish(true);
    const onError = () => finish(false);
    cancelScriptLoad = onError;
    const timeout = window.setTimeout(
      () => finish(false),
      GOOGLE_ADS_SCRIPT_LOAD_TIMEOUT_MILLISECONDS,
    );

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.id = GOOGLE_ADS_SCRIPT_ID;
      script.async = true;
      script.src = GOOGLE_ADS_SCRIPT_URL;
      script.dataset.googleAdsTagId = GOOGLE_ADS_TAG_ID;
      document.head.append(script);
    }
  });

  return scriptLoadPromise;
}

function deleteGoogleAdsCookies(): void {
  if (typeof document === "undefined") return;
  try {
    const names = document.cookie
      .split(";")
      .map((part) => part.trim().split("=")[0])
      .filter((name) => name.startsWith("_gcl_"));
    // The conversion linker may have set cookies on the parent domain.
    const labels = location.hostname.split(".");
    for (const name of names) {
      const expiry = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
      document.cookie = expiry;
      for (let i = 0; i < labels.length - 1; i++) {
        document.cookie = `${expiry}; Domain=${labels.slice(i).join(".")}`;
      }
    }
  } catch {
    // Storage can be blocked even in a first-party context.
  }
}

function discardUnloadedConversions(revoked = false): void {
  // Only modify our local queue while waiting on a slow or failed script.
  if (document.getElementById(GOOGLE_ADS_SCRIPT_ID)?.dataset.loaded === "true")
    return;
  const queue = browserWindow()?.dataLayer ?? [];
  for (let i = queue.length - 1; i >= 0; i--) {
    const entry = queue[i] as [
      string,
      string,
      { send_to?: string; ad_storage?: string },
    ];
    // A delayed script must not restore a prior click ID or consent grant
    // when the visitor makes a fresh choice on another page.
    if (revoked && entry?.[0] === "config" && entry[1] === GOOGLE_ADS_TAG_ID) {
      queue.splice(i, 1);
      googleAdsConfigured = false;
      continue;
    }
    if (
      revoked &&
      entry?.[0] === "consent" &&
      entry[1] === "update" &&
      entry[2] === conversionConsent
    ) {
      queue.splice(i, 1);
      continue;
    }
    if (
      entry?.[0] === "event" &&
      entry[1] === "conversion" &&
      typeof entry[2]?.send_to === "string" &&
      entry[2].send_to.startsWith(`${GOOGLE_ADS_TAG_ID}/`)
    ) {
      queue.splice(i, 1);
    }
  }
}

function denyGoogleAdsConsent(): void {
  if (!browserWindow() || consentGranted === false) return;
  try {
    const tag = gtag();
    if (tag) {
      // This is a local queue only. Basic mode never fetches a tag on refusal.
      queueConsentDefaults(tag);
      if (consentGranted === true) tag("consent", "update", deniedConsent);
    }
  } finally {
    // Local revocation must still work when a browser extension blocks gtag.
    consentGranted = false;
    cancelScriptLoad?.();
    discardUnloadedConversions(true);
    deleteGoogleAdsCookies();
    cancelPendingRetry();
    memoryDedupe.clear();
    try {
      storageFor("purchase")?.removeItem("_gcl_ls");
    } catch {
      // The local conversion linker store may be blocked.
    }
    clearGoogleAdsStorage(storageFor("purchase"));
    clearGoogleAdsStorage(storageFor("begin-checkout"));
  }
}

function prepareGoogleAdsTag(
  consent: Pick<PrivacyConsent, "marketing"> | null = configuredConsent(),
): PreparedGoogleAdsTag | null {
  if (
    consent?.marketing !== true ||
    !hasGoogleAdsConsent() ||
    !isGoogleAdsTrackingHost()
  ) {
    denyGoogleAdsConsent();
    return null;
  }

  const tag = gtag();
  if (!tag) return null;
  queueConsentDefaults(tag);
  if (consentGranted !== true) {
    tag("consent", "update", conversionConsent);
    consentGranted = true;
  }
  queueGoogleAdsConfiguration(tag);
  return { tag, scriptReady: loadGoogleAdsScript() };
}

/**
 * Synchronizes the Google tag with the persisted website consent. The external
 * script is only requested after explicit marketing/conversion consent.
 */
export async function syncGoogleAdsConsent(
  consent: Pick<PrivacyConsent, "marketing"> | null = configuredConsent(),
): Promise<boolean> {
  try {
    const prepared = prepareGoogleAdsTag(consent);
    return prepared ? await prepared.scriptReady : false;
  } catch {
    // A blocked tag must not interfere with the consent dialog.
    return false;
  }
}

function normalizeConversion(input: ConversionBase): ConversionBase | null {
  if (typeof input.currency !== "string") return null;
  const currency = input.currency.trim().toUpperCase();
  if (
    !Number.isFinite(input.value) ||
    input.value <= 0 ||
    input.value > 1_000_000 ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    return null;
  }
  return { ...input, currency };
}

function validReference(kind: ConversionKind, value: unknown): value is string {
  if (typeof value !== "string") return false;
  // Never send a Stripe session ID or any identifying account data.
  return kind === "begin-checkout"
    ? /^start_[a-f0-9]{32}$/.test(value)
    : /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      );
}

function storageFor(kind: ConversionKind): Storage | null {
  const browser = browserWindow();
  if (!browser) return null;
  try {
    return kind === "purchase" ? browser.localStorage : browser.sessionStorage;
  } catch {
    return null;
  }
}

function dedupeKey(kind: ConversionKind, reference: string): string {
  return `${DEDUPE_PREFIX}${kind}:${reference}`;
}

function wasTracked(kind: ConversionKind, reference: string): boolean {
  const key = dedupeKey(kind, reference);
  if (memoryDedupe.has(key)) return true;
  try {
    return storageFor(kind)?.getItem(key) === "1";
  } catch {
    return false;
  }
}

function markTracked(kind: ConversionKind, reference: string): void {
  const key = dedupeKey(kind, reference);
  memoryDedupe.add(key);
  try {
    storageFor(kind)?.setItem(key, "1");
  } catch {
    // The in-memory marker still prevents duplicates in restricted browsers.
  }
}

function pendingKey(kind: ConversionKind, reference: string): string {
  return `${DEDUPE_PREFIX}pending-${kind}:${reference}`;
}

function clearGoogleAdsStorage(storage: Storage | null): void {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith("swv:google-ads:")) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Restricted storage must not affect checkout or consent updates.
  }
}

function storePendingConversion(
  kind: ConversionKind,
  reference: string,
  { value, currency }: ConversionBase,
): void {
  const storage = storageFor(kind);
  if (!storage) return;
  try {
    const key = pendingKey(kind, reference);
    if (!storage.getItem(key)) {
      const pending: PendingConversion = {
        kind,
        reference,
        value,
        currency,
        createdAt: Date.now(),
      };
      storage.setItem(key, JSON.stringify(pending));
    }
    schedulePendingRetry();
  } catch {
    // The conversion can still be queued without a durable browser retry.
  }
}

function removePendingConversion(
  kind: ConversionKind,
  reference: string,
): void {
  try {
    storageFor(kind)?.removeItem(pendingKey(kind, reference));
  } catch {
    // A completed Google command must not fail because storage is restricted.
  }
}

function readPendingConversions(): PendingConversion[] {
  if (!hasGoogleAdsConsent() || !isGoogleAdsTrackingHost()) return [];
  const pending: PendingConversion[] = [];
  for (const kind of ["purchase", "begin-checkout"] as const) {
    const storage = storageFor(kind);
    if (!storage) continue;
    try {
      // Iterate backwards so removing an obsolete record never skips its neighbor.
      for (let index = storage.length - 1; index >= 0; index -= 1) {
        const key = storage.key(index);
        if (!key) continue;
        if (key.startsWith(LEGACY_PENDING_PREFIX)) {
          storage.removeItem(key);
          continue;
        }
        if (!key.startsWith(pendingKey(kind, ""))) continue;
        try {
          const entry = JSON.parse(
            storage.getItem(key) ?? "null",
          ) as PendingConversion | null;
          if (
            entry?.kind === kind &&
            validReference(kind, entry.reference) &&
            key === pendingKey(kind, entry.reference) &&
            normalizeConversion(entry) &&
            Number.isSafeInteger(entry.createdAt) &&
            entry.createdAt <= Date.now() &&
            Date.now() - entry.createdAt <= MAX_PENDING_AGE[kind] &&
            !wasTracked(kind, entry.reference)
          ) {
            pending.push(entry);
            continue;
          }
        } catch {
          // Remove unreadable entries below.
        }
        storage.removeItem(key);
      }
    } catch {
      // The other storage may still be available.
    }
  }
  return pending;
}

function cancelPendingRetry(): void {
  if (retryTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(retryTimer);
  }
  retryTimer = null;
  retryAttempt = 0;
}

function schedulePendingRetry(): void {
  const browser = browserWindow();
  if (
    !browser ||
    retryTimer !== null ||
    retryAttempt >= RETRY_DELAYS_MILLISECONDS.length ||
    !hasGoogleAdsConsent() ||
    !isGoogleAdsTrackingHost()
  ) {
    return;
  }

  const delay = RETRY_DELAYS_MILLISECONDS[retryAttempt];
  retryAttempt += 1;
  retryTimer = browser.setTimeout(() => {
    retryTimer = null;
    if (!hasGoogleAdsConsent() || !isGoogleAdsTrackingHost()) return;
    void retryPendingGoogleAdsConversions().finally(() => {
      if (readPendingConversions().length === 0) {
        cancelPendingRetry();
      } else {
        schedulePendingRetry();
      }
    });
  }, delay);
}

async function trackConversion(
  kind: ConversionKind,
  reference: string,
  conversion: ConversionBase,
): Promise<boolean> {
  const normalized = normalizeConversion(conversion);
  const key = dedupeKey(kind, reference);
  if (
    !normalized ||
    !validReference(kind, reference) ||
    !hasGoogleAdsConsent() ||
    !isGoogleAdsTrackingHost() ||
    wasTracked(kind, reference) ||
    inFlightConversions.has(key)
  ) {
    return false;
  }

  inFlightConversions.add(key);
  try {
    storePendingConversion(kind, reference, normalized);
    const prepared = prepareGoogleAdsTag();
    if (!prepared || !hasGoogleAdsConsent()) return false;
    if (wasTracked(kind, reference)) return false;

    const processed = await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (result: boolean) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(callbackTimeout);
        resolve(result);
      };
      const callbackTimeout = window.setTimeout(
        () => finish(false),
        GOOGLE_ADS_EVENT_ACK_TIMEOUT_MILLISECONDS,
      );

      // Queue the conversion before waiting for the asynchronous Google script.
      // gtag.js is designed to drain this queue after it loads; waiting first can
      // lose a purchase when the success page navigates away on a cold request.
      prepared.tag("event", "conversion", {
        ...measurementPage(),
        send_to:
          kind === "purchase"
            ? GOOGLE_ADS_PURCHASE_DESTINATION
            : GOOGLE_ADS_BEGIN_CHECKOUT_DESTINATION,
        value: normalized.value,
        currency: normalized.currency,
        transaction_id: reference,
        event_callback: () => finish(true),
        event_timeout: GOOGLE_ADS_EVENT_TIMEOUT_MILLISECONDS,
      });
      void prepared.scriptReady.then((loaded) => {
        if (!loaded) finish(false);
      });
    });
    if (!processed || !hasGoogleAdsConsent() || consentGranted !== true)
      return false;

    markTracked(kind, reference);
    removePendingConversion(kind, reference);
    if (readPendingConversions().length === 0) cancelPendingRetry();
    try {
      normalized.eventCallback?.();
    } catch {
      // A consumer callback must never turn a processed conversion into a retry.
    }
    return true;
  } catch {
    // A failing third-party tag must not stop checkout or a later retry.
    return false;
  } finally {
    inFlightConversions.delete(key);
  }
}

export function trackGoogleAdsBeginCheckout({
  conversionId,
  ...conversion
}: GoogleAdsBeginCheckout): Promise<boolean> {
  return trackConversion("begin-checkout", conversionId, conversion);
}

export function trackGoogleAdsPurchase({
  transactionId,
  ...conversion
}: GoogleAdsPurchase): Promise<boolean> {
  return trackConversion("purchase", transactionId, conversion);
}

export async function retryPendingGoogleAdsConversions(): Promise<number> {
  if (!hasGoogleAdsConsent() || !isGoogleAdsTrackingHost()) return 0;
  let tracked = 0;
  for (const { kind, reference, value, currency } of readPendingConversions()) {
    if (await trackConversion(kind, reference, { value, currency }))
      tracked += 1;
  }
  return tracked;
}

// Static property access is required for Next's client build.
const funnelLabels = {
  swv_lash_complete: process.env.NEXT_PUBLIC_GOOGLE_ADS_LASH_COMPLETE_LABEL,
  swv_mia_complete: process.env.NEXT_PUBLIC_GOOGLE_ADS_MIA_COMPLETE_LABEL,
  swv_demo_offer: process.env.NEXT_PUBLIC_GOOGLE_ADS_DEMO_OFFER_LABEL,
  swv_checkout_open: process.env.NEXT_PUBLIC_GOOGLE_ADS_CHECKOUT_OPEN_LABEL,
  swv_identity_complete:
    process.env.NEXT_PUBLIC_GOOGLE_ADS_IDENTITY_COMPLETE_LABEL,
  swv_billing_complete:
    process.env.NEXT_PUBLIC_GOOGLE_ADS_BILLING_COMPLETE_LABEL,
  swv_payment_ready: process.env.NEXT_PUBLIC_GOOGLE_ADS_PAYMENT_READY_LABEL,
  swv_course_inquiry: process.env.NEXT_PUBLIC_GOOGLE_ADS_COURSE_INQUIRY_LABEL,
} as const;

export type FunnelAction = keyof typeof funnelLabels;

function funnelDestination(action: FunnelAction) {
  if (!Object.hasOwn(funnelLabels, action)) return null;
  const label = funnelLabels[action]?.trim();
  if (
    !label ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(label) ||
    label === GOOGLE_ADS_BEGIN_CHECKOUT_LABEL ||
    label === GOOGLE_ADS_PURCHASE_LABEL ||
    Object.values(funnelLabels).filter((value) => value?.trim() === label)
      .length !== 1
  )
    return null;
  return GOOGLE_ADS_TAG_ID + "/" + label;
}

export function canMeasureFunnelAds(): boolean {
  return (
    readFunnelConsent()?.marketing === true &&
    isGoogleAdsTrackingHost() &&
    (process.env.NODE_ENV !== "production" ||
      location.origin === "https://www.schulung-wimpernverlaengerung.de")
  );
}

// A marker denotes one attempted enqueue, never a delivery receipt.
// No money, order identifiers or retries for observation-only actions.
export function trackGoogleAdsFunnel(action: FunnelAction): boolean {
  try {
    if (!canMeasureFunnelAds()) return false;
    const destination = funnelDestination(action);
    if (!destination) return false;
    const key =
      "swv:google-ads:funnel:" + cookieConsentVersion() + ":" + action;
    if (memoryDedupe.has(key) || inFlightConversions.has(key)) return false;
    const storage = storageFor("begin-checkout");
    try {
      if (storage?.getItem(key) === "1") return false;
    } catch {
      // Keep using the in-memory set.
    }
    inFlightConversions.add(key);
    try {
      const prepared = prepareGoogleAdsTag();
      if (!prepared || !canMeasureFunnelAds()) return false;
      prepared.tag("event", "conversion", {
        send_to: destination,
        ...measurementPage(),
      });
      if (!canMeasureFunnelAds()) return false;
      memoryDedupe.add(key);
      try {
        storage?.setItem(key, "1");
      } catch {
        // The tab still deduplicates until a hard reload.
      }
      return true;
    } finally {
      inFlightConversions.delete(key);
    }
  } catch {
    return false;
  }
}
