export const CONSENT_COOKIE = "swv_consent";
export const CONSENT_ID_COOKIE = "swv_consent_id";
export const CONSENT_UPDATED_EVENT = "swv:consent-updated";
export const DEFAULT_COOKIE_CONSENT_VERSION = "cookies-2026-12-22";
export const CONSENT_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

export function cookieConsentVersion(): string {
  return (
    process.env.NEXT_PUBLIC_COOKIE_CONSENT_VERSION?.trim() ||
    DEFAULT_COOKIE_CONSENT_VERSION
  );
}

export type PrivacyConsent = {
  version: string;
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
};

export function serializePrivacyConsent(consent: PrivacyConsent): string {
  // ResponseCookies performs the required HTTP cookie encoding. Returning an
  // already encoded value here would encode "%" a second time and make the
  // browser persist "%257C" instead of the intended field separator.
  return [
    consent.version,
    consent.analytics ? "1" : "0",
    consent.marketing ? "1" : "0",
    consent.updatedAt,
  ].join("|");
}

export function parsePrivacyConsent(
  value: string | null | undefined,
  expectedVersion: string,
): PrivacyConsent | null {
  if (!value) return null;
  try {
    const decoded = decodeURIComponent(value);
    // Accept cookies written by the former double-encoding implementation so
    // an existing choice remains valid immediately after this fix ships.
    const normalized = decoded.includes("|")
      ? decoded
      : decodeURIComponent(decoded);
    const fields = normalized.split("|");
    const isLegacyFormat = fields.length === 3;
    const [version, analytics] = fields;
    const marketing = isLegacyFormat ? "0" : fields[2];
    const updatedAt = isLegacyFormat ? fields[2] : fields[3];
    if (
      (!isLegacyFormat && fields.length !== 4) ||
      version !== expectedVersion ||
      !["0", "1"].includes(analytics) ||
      !["0", "1"].includes(marketing) ||
      !updatedAt ||
      Number.isNaN(Date.parse(updatedAt))
    ) {
      return null;
    }
    return {
      version,
      necessary: true,
      analytics: analytics === "1",
      marketing: marketing === "1",
      updatedAt,
    };
  } catch {
    return null;
  }
}

// If a write is blocked, the old opt-in can still be readable. Narrow only
// that receipt in this document until the browser has a different decision.
let revokedReceipt: PrivacyConsent | undefined;

export function readBrowserPrivacyConsent(
  expectedVersion: string,
): PrivacyConsent | null {
  if (typeof document === "undefined") return null;
  try {
    const raw = document.cookie
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${CONSENT_COOKIE}=`))
      ?.slice(CONSENT_COOKIE.length + 1);
    const consent = parsePrivacyConsent(raw, expectedVersion);
    if (!consent) return null;
    const age = Date.now() - Date.parse(consent.updatedAt);
    // Also enforce the lifetime on already open pages and restored cookies.
    if (age < -60_000 || age >= CONSENT_MAX_AGE_SECONDS * 1000) return null;
    if (
      revokedReceipt?.version === expectedVersion &&
      revokedReceipt.updatedAt === consent.updatedAt
    ) {
      return {
        ...consent,
        analytics: consent.analytics && revokedReceipt.analytics,
        marketing: consent.marketing && revokedReceipt.marketing,
      };
    }
    return consent;
  } catch {
    // Sandboxed documents and some private browsers disable cookie access.
    return null;
  }
}

// A build still configured for the former two-payment notice must never
// interpret that choice as consent to the extended funnel.
export function readFunnelConsent(): PrivacyConsent | null {
  const version = cookieConsentVersion();
  if (
    !/^cookies-\d{4}-\d{2}-\d{2}$/.test(version) ||
    version < DEFAULT_COOKIE_CONSENT_VERSION
  )
    return null;
  return readBrowserPrivacyConsent(version);
}

// Withdraw immediately even when the proof endpoint is unavailable. New
// permissions can only come from the server after recording the choice.
export function restrictBrowserPrivacyConsent(
  version: string,
  analytics: boolean,
  marketing: boolean,
): PrivacyConsent | null {
  const stored = readBrowserPrivacyConsent(version);
  if (
    (analytics || marketing) &&
    !(stored?.analytics && !analytics) &&
    !(stored?.marketing && !marketing)
  )
    return null;

  const restricted: PrivacyConsent = {
    necessary: true,
    version,
    analytics: analytics && !!stored?.analytics,
    marketing: marketing && !!stored?.marketing,
    updatedAt: new Date().toISOString(),
  };
  try {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(serializePrivacyConsent(restricted))}; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  } catch {
    // A refusal is still effective for this page when persistence is blocked.
  }
  if (stored && (stored.analytics || stored.marketing)) {
    revokedReceipt = { ...restricted, updatedAt: stored.updatedAt };
  }
  return restricted;
}
