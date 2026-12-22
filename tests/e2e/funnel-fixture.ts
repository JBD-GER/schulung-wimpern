import type { Page } from "@playwright/test";
import {
  CONSENT_COOKIE,
  cookieConsentVersion,
  serializePrivacyConsent,
} from "../../src/lib/privacy-consent";

export async function setupFunnelTest(
  page: Page,
  { analytics = true, marketing = true } = {},
) {
  const url = process.env.PLAYWRIGHT_BASE_URL;
  if (!url || !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) {
    throw new Error("Nur mit dem isolierten Testserver ausführbar.");
  }
  await page.context().addCookies([
    {
      url,
      name: CONSENT_COOKIE,
      value: encodeURIComponent(
        serializePrivacyConsent({
          version: cookieConsentVersion(),
          necessary: true,
          analytics,
          marketing,
          updatedAt: new Date().toISOString(),
        }),
      ),
    },
  ]);
  // The dev app never injects Vercel Analytics. Capture SDK calls locally.
  await page.addInitScript(() => {
    window.vaq = [];
    window.va = (event, properties) => window.vaq?.push([event, properties]);
  });
  // Block external resources and refuse every API call without a test double.
  await page.context().route("**/*", (route) => {
    const target = new URL(route.request().url());
    if (target.origin !== url) return route.abort();
    if (target.pathname === "/api/auth/session") {
      return route.fulfill({ json: { authenticated: false } });
    }
    if (target.pathname === "/api/checkout/intent/status") {
      return route.fulfill({
        status: 401,
        json: { error: "checkout_intent_required" },
      });
    }
    if (target.pathname.startsWith("/api/")) return route.abort();
    return route.continue();
  });
}

export function analyticsEvents(page: Page) {
  return page.evaluate(() =>
    (window.vaq ?? [])
      .filter(([type]) => type === "event")
      .map(([, event]) => event),
  );
}

export function adsActions(page: Page) {
  return page.evaluate(() => {
    type Command = [string, string, { send_to?: string }];
    const queue =
      (window as Window & { dataLayer?: Command[] }).dataLayer ?? [];
    return queue
      .filter((entry) => entry[0] === "event" && entry[1] === "conversion")
      .map((entry) => {
        if (Object.prototype.toString.call(entry) !== "[object Arguments]") {
          throw new Error("Ungültiges dataLayer-Format");
        }
        return entry[2].send_to?.replace(/^AW-17687107752\/test_/, "");
      });
  });
}
