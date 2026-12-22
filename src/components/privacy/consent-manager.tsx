"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";

import { ConsentDialog } from "./consent-dialog";
import { analyticsEntry, resetAnalyticsVisit } from "@/lib/client/analytics";
import {
  cancelFunnelNavigation,
  checkFunnelDestination,
  listenForFunnelNavigation,
} from "@/lib/client/funnel";
import {
  retryPendingGoogleAdsConversions,
  syncGoogleAdsConsent,
} from "@/lib/client/google-ads";
import {
  CONSENT_UPDATED_EVENT,
  CONSENT_MAX_AGE_SECONDS,
  readBrowserPrivacyConsent,
  restrictBrowserPrivacyConsent,
  type PrivacyConsent,
} from "@/lib/privacy-consent";

type ConsentContextValue = {
  consent: PrivacyConsent | null;
  saving: boolean;
  error: string | null;
  saveConsent: (analytics: boolean, marketing: boolean) => Promise<boolean>;
  openSettings: () => void;
};

const ConsentContext = createContext<ConsentContextValue | null>(null);

// These pages must remain readable before the visitor decides.
const legalPaths = new Set([
  "/datenschutz",
  "/impressum",
  "/agb",
  "/cookie-einstellungen",
]);

const privatePaths = [
  "/aufgaben",
  "/admin",
  "/dashboard",
  "/profil",
  "/schulung",
  "/zertifikat",
  "/checkout",
  "/zahlung-erfolgreich",
  "/login",
  "/passwort-",
];

const anonymizedFunnelPaths = ["/checkout", "/zahlung-erfolgreich"];

export function protectAnalyticsEvent(
  event: BeforeSendEvent,
): BeforeSendEvent | null {
  try {
    const url = new URL(event.url);
    const privatePath = privatePaths.some((path) =>
      url.pathname.startsWith(path),
    );
    if (privatePath) {
      const funnelPath = anonymizedFunnelPaths.find((path) =>
        url.pathname.startsWith(path),
      );
      if (event.type === "pageview" || !funnelPath) return null;
      url.pathname = funnelPath;
    }
    url.search = "";
    url.hash = "";
    return { ...event, url: url.toString() };
  } catch {
    return null;
  }
}

export function usePrivacyConsent(): ConsentContextValue {
  const value = useContext(ConsentContext);
  if (!value) throw new Error("usePrivacyConsent requires the ConsentManager.");
  return value;
}

export function ConsentManager({
  version,
  children,
}: {
  version: string;
  children: ReactNode;
}) {
  const [consent, setConsent] = useState<PrivacyConsent | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const pathname = usePathname();
  const entry = useRef(pathname);
  const channel = useRef<BroadcastChannel | null>(null);
  const localRefusal = useRef<PrivacyConsent | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let expiry: number | undefined;
    const refresh = () => {
      window.clearTimeout(expiry);
      const stored = readBrowserPrivacyConsent(version) ?? localRefusal.current;
      if (stored && (stored.analytics || stored.marketing)) {
        const remaining =
          Date.parse(stored.updatedAt) +
          CONSENT_MAX_AGE_SECONDS * 1000 -
          Date.now();
        expiry = window.setTimeout(
          refresh,
          Math.max(1, Math.min(remaining, 2_000_000_000)),
        );
      }
      setConsent((current) =>
        current?.updatedAt === stored?.updatedAt &&
        current?.marketing === stored?.marketing &&
        current?.analytics === stored?.analytics
          ? current
          : stored,
      );
      setLoaded(true);
    };
    const timer = window.setTimeout(refresh, 0);
    if (window.BroadcastChannel) {
      channel.current = new BroadcastChannel(CONSENT_UPDATED_EVENT);
      channel.current.onmessage = refresh;
    }
    window.addEventListener(CONSENT_UPDATED_EVENT, refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(expiry);
      window.removeEventListener(CONSENT_UPDATED_EVENT, refresh);
      channel.current?.close();
      channel.current = null;
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [version]);

  useEffect(listenForFunnelNavigation, []);

  useEffect(() => {
    checkFunnelDestination(pathname);
    if (pathname !== entry.current) entry.current = "";
  }, [pathname]);

  useEffect(() => {
    if (!loaded) return;
    cancelFunnelNavigation();
    if (consent?.analytics) analyticsEntry(entry.current);
    else {
      if (consent) entry.current = "";
      resetAnalyticsVisit();
    }
  }, [loaded, consent]);

  useEffect(() => {
    if (!loaded) return;
    let disposed = false;
    const syncAndRetryConversions = async () => {
      const ready = await syncGoogleAdsConsent(consent);
      if (disposed || !ready || consent?.marketing !== true) return;
      await retryPendingGoogleAdsConversions();
    };
    const retryConversions = () => void syncAndRetryConversions();
    const retryVisibleConversions = () => {
      if (document.visibilityState === "visible") retryConversions();
    };

    void syncAndRetryConversions();
    if (consent?.marketing !== true) {
      return () => {
        disposed = true;
      };
    }

    window.addEventListener("online", retryConversions);
    window.addEventListener("pageshow", retryConversions);
    document.addEventListener("visibilitychange", retryVisibleConversions);
    return () => {
      disposed = true;
      window.removeEventListener("online", retryConversions);
      window.removeEventListener("pageshow", retryConversions);
      document.removeEventListener("visibilitychange", retryVisibleConversions);
    };
  }, [consent, loaded]);

  const saveConsent = useCallback(
    async (analytics: boolean, marketing: boolean) => {
      setSaving(true);
      setError(null);
      const restricted = restrictBrowserPrivacyConsent(
        version,
        analytics,
        marketing,
      );
      const isRefusal = !analytics && !marketing;
      if (restricted) {
        cancelFunnelNavigation();
        if (!restricted.analytics) resetAnalyticsVisit();
        if (!restricted.marketing) void syncGoogleAdsConsent(restricted);
        setConsent(restricted);
        if (isRefusal) {
          localRefusal.current = restricted;
          setSettingsOpen(false);
        }
        channel.current?.postMessage("refresh");
      }

      try {
        const response = await fetch("/api/privacy/consent", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ analytics, marketing, version }),
          keepalive: true,
          signal: AbortSignal.timeout(8000),
        });
        const data = (await response.json().catch(() => ({}))) as {
          consent?: PrivacyConsent;
        };
        // Require a matching server receipt and readable cookie. Closing the
        // dialog or a failed request never counts as a new permission.
        const stored = readBrowserPrivacyConsent(version);
        if (
          !response.ok ||
          !stored ||
          stored.analytics !== analytics ||
          stored.marketing !== marketing ||
          stored.updatedAt !== data.consent?.updatedAt ||
          data.consent.version !== version ||
          data.consent.analytics !== analytics ||
          data.consent.marketing !== marketing
        ) {
          setError(
            response.status === 409
              ? "Die Cookie-Einstellungen haben sich geändert. Bitte lade die Seite neu."
              : isRefusal
                ? "Optionale Dienste bleiben hier aus. Die Auswahl konnte nicht bestätigt werden."
                : "Die Auswahl konnte nicht gespeichert werden. Versuche es erneut oder nutze nur notwendige Cookies.",
          );
          return false;
        }
        localRefusal.current = null;
        setConsent(stored);
        setSettingsOpen(false);
        channel.current?.postMessage("refresh");
        window.dispatchEvent(
          new CustomEvent(CONSENT_UPDATED_EVENT, { detail: stored }),
        );
        return true;
      } catch {
        setError(
          isRefusal
            ? "Optionale Dienste bleiben hier aus. Die Auswahl konnte nicht bestätigt werden."
            : "Die Verbindung ist fehlgeschlagen. Versuche es erneut oder nutze nur notwendige Cookies.",
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [version],
  );

  const openSettings = useCallback(() => {
    setError(null);
    setSettingsOpen(true);
  }, []);

  const consentAwareBeforeSend = useCallback(
    (event: BeforeSendEvent) => {
      if (!readBrowserPrivacyConsent(version)?.analytics) return null;
      return protectAnalyticsEvent(event);
    },
    [version],
  );

  const bannerVisible =
    loaded && (settingsOpen || (!consent && !legalPaths.has(pathname)));

  return (
    <ConsentContext.Provider
      value={{ consent, saving, error, saveConsent, openSettings }}
    >
      {children}
      {consent?.analytics && process.env.NODE_ENV !== "development" ? (
        <Analytics beforeSend={consentAwareBeforeSend} />
      ) : null}
      {bannerVisible ? (
        <ConsentDialog
          key={consent?.updatedAt}
          initialConsent={consent}
          showSettings={settingsOpen}
          onDismiss={() => setSettingsOpen(false)}
          onSave={saveConsent}
          saving={saving}
          error={error}
        />
      ) : null}
    </ConsentContext.Provider>
  );
}
