import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import {
  CONSENT_COOKIE,
  cookieConsentVersion,
  serializePrivacyConsent,
} from "../../src/lib/privacy-consent";

test.beforeEach(async ({ context, baseURL }) => {
  // Public flows start after rejection. Test the first visit separately and
  // never create live consent records as part of the browser tests.
  await context.addCookies([
    {
      url: baseURL!,
      name: CONSENT_COOKIE,
      value: encodeURIComponent(
        serializePrivacyConsent({
          version: cookieConsentVersion(),
          necessary: true,
          analytics: false,
          marketing: false,
          updatedAt: new Date().toISOString(),
        }),
      ),
    },
  ]);
});

test("Startseite hat eine H1 und keinen horizontalen Überlauf", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("Login ist beschriftet und noindex", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("öffentliche Seite hat keine kritischen automatischen A11y-Befunde", async ({
  page,
}) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .disableRules(["color-contrast"])
    .analyze();
  expect(
    results.violations.filter((issue) => issue.impact === "critical"),
  ).toEqual([]);
});

test("Checkout und Zertifikatsprüfung bleiben mobil bedienbar und noindex", async ({
  page,
}) => {
  await page.goto("/checkout");
  await expect(
    page.getByRole("heading", { name: "Deinen Schulungsplatz buchen" }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    ),
  ).toBe(false);

  await page.goto("/zertifikat/pruefen");
  await expect(page.getByLabel("Zertifikatsnummer")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("geschützte Bereiche leiten ohne Sitzung sicher zum Login", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
  await expect(page.getByLabel("E-Mail-Adresse")).toBeVisible();
});

test("Legacy-URLs verwenden direkte 301-Weiterleitungen", async ({
  request,
}) => {
  const response = await request.get("/registrieren", { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  expect(response.headers().location).toBe("/checkout");

  const protectedLegacy = await request.get("/kurs", { maxRedirects: 0 });
  expect(protectedLegacy.status()).toBe(301);
  expect(protectedLegacy.headers().location).toMatch(
    /\/login\?next=%2Fschulung$/,
  );
});

test("Sitemap enthält keine persönlichen oder administrativen Seiten", async ({
  request,
}) => {
  const response = await request.get("/sitemap.xml");
  expect(response.ok()).toBe(true);
  const sitemap = await response.text();
  expect(sitemap).toContain("/kooperationen</loc>");
  for (const path of [
    "/dashboard",
    "/schulung",
    "/profil",
    "/admin",
    "/checkout",
    "/zertifikat/pruefen",
  ]) {
    expect(sitemap).not.toContain(path);
  }
});

test("Die Detailseite zeigt das Zertifikat zuerst und die Kursleiterin nach den FAQ", async ({
  page,
}) => {
  await page.goto("/weiterbildung");
  const order = [
    "zertifikat",
    "lernplattform",
    "probelektion",
    "inhalte",
    "online-schulung",
    "faq",
    "lea",
  ];
  const sections = page.locator(order.map((id) => `main #${id}`).join(", "));
  await expect(sections).toHaveCount(order.length);
  expect(
    await sections.evaluateAll((nodes) => nodes.map((node) => node.id)),
  ).toEqual(order);
  const certificate = page.locator("#zertifikat img");
  await certificate.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      certificate.evaluate((node: HTMLImageElement) => node.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.locator("#online-schulung h2")).toContainText(
    "Wimpernverlängerung online lernen",
  );
});

test("Kursdetails öffnen die ausgewählte Lektion und zeigen die Bewertung als Text", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("#inhalte")
    .getByRole("link", { name: /Kundinnen gewinnen/ })
    .click();
  await expect(page).toHaveURL(
    /weiterbildung\?lektion=kundinnen-gewinnen#kundinnen-gewinnen$/,
  );
  await expect(page.locator("#kundinnen-gewinnen details[open]")).toHaveCount(
    1,
  );
  await expect(page.locator("#kundinnen-gewinnen")).toContainText(
    "Nina zum Erstgespräch einladen",
  );
  const rating = page.getByText("48 Bewertungen", { exact: true });
  await expect(rating).toBeVisible();
  expect(await rating.evaluate((e) => e.closest("a, button"))).toBeNull();
  await expect(rating.locator("..").locator("svg")).toHaveCount(5);
});

async function expectStilDeskOffer(section: Locator) {
  await expect(section).toContainText(/dauerhaft\s+15\s*%\s+Rabatt/i);
  await expect(section).toContainText("12,90 € pro Monat inkl. MwSt.");
  await expect(section).toContainText("separaten E-Mail");
}

test("Der Footer führt zur Kooperation mit StilDesk und zur Kursbuchung", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Footer-Navigation" })
    .getByRole("link", { name: "Kooperationen" })
    .click();
  await expect(page).toHaveURL(/\/kooperationen$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expectStilDeskOffer(main);
  await expect(
    main.getByRole("link", { name: "StilDesk.com" }),
  ).toHaveAttribute("href", "https://stildesk.com/");
  await expect(main.locator('a[href="/weiterbildung#buchen"]')).toBeVisible();

  const preview = main.getByRole("group", { name: "StilDesk-Vorschau" });
  const image = preview.locator("button img");
  for (const name of ["Anfrage", "Termin", "Rechnung", "Website"]) {
    const button = preview.getByRole("button", { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(image).toHaveAttribute(
      "src",
      `/brand/stildesk/${name.toLowerCase()}.webp`,
    );
    await image.evaluate((img: HTMLImageElement) => img.decode());
  }
  await preview.getByRole("button", { name: "Neue Anfrage ansehen" }).click();
  await expect(
    preview.getByRole("button", { name: "Anfrage", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

for (const path of ["/", "/weiterbildung"]) {
  test(
    "StilDesk-Rabatt und Link zur Kooperation auf " + path,
    async ({ page }) => {
      await page.goto(path);
      const section = page.locator("#stildesk");
      await expectStilDeskOffer(section);
      await expect(
        section.getByRole("link", { name: "StilDesk entdecken" }),
      ).toHaveAttribute("href", "/kooperationen");
      await expect(
        section.getByRole("group", { name: "StilDesk-Vorschau" }),
      ).toBeVisible();
    },
  );

  test(
    "Dashboard-Einblicke, Vergrößerung und Bildwechsel auf " + path,
    async ({ page }) => {
      await page.goto(path);
      const section = page.getByRole("region", {
        name: "Einblick ins Dashboard",
      });
      for (const name of ["Praxis", "Abschluss", "Lernstand"]) {
        await section.getByRole("button", { name, exact: true }).click();
        await expect(
          section.getByRole("button", { name, exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
        const screenshot = section
          .getByRole("button", { name: "Dashboard vergrößern" })
          .locator("img");
        await screenshot.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            screenshot.evaluate((e: HTMLImageElement) => e.naturalWidth),
          )
          .toBeGreaterThan(0);
        const isPhone = (page.viewportSize()?.width ?? 0) < 640;
        expect(
          await screenshot.evaluate((e: HTMLImageElement) =>
            e.currentSrc.includes("mobile"),
          ),
        ).toBe(isPhone);
        await section
          .getByRole("button", { name: "Dashboard vergrößern" })
          .click();
        const modal = page.getByRole("dialog", {
          name: "Ansicht des Lernbereichs",
        });
        await expect(modal).toBeVisible();
        await expect(modal).toContainText(name);
        await modal.getByRole("button", { name: "Ansicht schließen" }).click();
        await expect(modal).toBeHidden();
      }
      const gallery = page.getByRole("figure", {
        name: "Einblicke in die Schulung",
      });
      const original = await gallery.locator("img").getAttribute("alt");
      await gallery.getByRole("button", { name: "Nächstes Bild" }).click();
      await expect(gallery.locator("img")).not.toHaveAttribute(
        "alt",
        original!,
      );
      await gallery.getByRole("button", { name: "Vorheriges Bild" }).click();
      await expect(gallery.locator("img")).toHaveAttribute("alt", original!);
    },
  );
}
