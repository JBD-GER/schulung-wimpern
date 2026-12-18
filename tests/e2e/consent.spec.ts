import { expect, test } from "@playwright/test";
import {
  CONSENT_COOKIE,
  serializePrivacyConsent,
} from "../../src/lib/privacy-consent";

const optionalRequests =
  /googletagmanager\.com|googleadservices\.com|doubleclick\.net|googlesyndication\.com|vercel-scripts\.com|\/_vercel\/insights\//;

test("Der direkte Aufruf des Checkouts lädt noch kein Stripe.js", async ({
  page,
}) => {
  const stripeRequests: string[] = [];
  await page.route(/\.stripe\.com\//, (route) => {
    stripeRequests.push(route.request().url());
    return route.abort();
  });
  await page.goto("/checkout");
  await expect(
    page.getByRole("dialog", { name: "Deine Privatsphäre" }),
  ).toBeVisible();
  expect(stripeRequests).toEqual([]);
});

test("Eine aktive Entscheidung geht jeder Messung voraus, auch auf kleinen Bildschirmen", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route(optionalRequests, (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.route("**/api/privacy/consent", (route) =>
    route.fulfill({ status: 503, json: { ok: false } }),
  );
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "Deine Privatsphäre" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Datenschutz" }),
  ).toHaveAttribute("href", "/datenschutz#cookie-einstellungen");
  await dialog.getByRole("button", { name: "Auswahl anpassen" }).click();
  await expect(
    dialog.getByRole("checkbox", { name: "Anonyme Statistik" }),
  ).not.toBeChecked();
  const marketing = dialog.getByRole("checkbox", { name: "Google Ads" });
  await expect(marketing).not.toBeChecked();
  await marketing.check();
  expect(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
  await dialog.getByRole("button", { name: "Auswahl speichern" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "Nur notwendige" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(dialog).toBeHidden();
  expect(requests).toEqual([]);
});

test("Google Ads kann ohne Statistik separat gewählt und wieder widerrufen werden", async ({
  page,
  context,
}) => {
  await page.route(optionalRequests, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "",
    }),
  );
  await page.route("**/api/privacy/consent", async (route) => {
    const consent = {
      ...route.request().postDataJSON(),
      necessary: true,
      updatedAt: new Date().toISOString(),
    };
    // WebKit does not store Set-Cookie on intercepted responses. Reproduce
    // the same persisted choice across engines without writing a live record.
    await context.addCookies([
      {
        url: new URL(route.request().url()).origin,
        name: CONSENT_COOKIE,
        value: encodeURIComponent(serializePrivacyConsent(consent)),
        sameSite: "Lax",
      },
    ]);
    return route.fulfill({
      json: { ok: true, consent },
    });
  });
  await page.goto("/cookie-einstellungen");
  await page.getByRole("button", { name: "Auswahl anpassen" }).click();
  const dialog = page.getByRole("dialog", { name: "Deine Privatsphäre" });
  await dialog.getByRole("checkbox", { name: "Google Ads" }).check();
  await dialog.getByRole("button", { name: "Auswahl speichern" }).click();
  await expect(dialog).toBeHidden();
  const cookie = async () => {
    const value = (await context.cookies()).find(
      ({ name }) => name === CONSENT_COOKIE,
    )?.value;
    return decodeURIComponent(value || "");
  };
  await expect.poll(cookie).toContain("|0|1|");
  await page.reload();
  await expect(page.getByText("Aktiv", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Nur notwendige verwenden" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "gespeichert" }),
  ).toBeVisible();
  await expect.poll(cookie).toContain("|0|0|");
  await expect(page.getByText("Aus", { exact: true })).toHaveCount(2);
});
