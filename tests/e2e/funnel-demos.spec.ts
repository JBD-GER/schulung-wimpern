import { expect, test, type Page } from "@playwright/test";
import { adsActions, analyticsEvents, setupFunnelTest } from "./funnel-fixture";

test.skip(
  process.env.SWV_FUNNEL_FIXTURE !== "1",
  "Isoliertes Tracking-Setup erforderlich",
);

async function openPage(
  page: Page,
  path: string,
  consent?: Parameters<typeof setupFunnelTest>[1],
) {
  await setupFunnelTest(page, consent);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  // Wait for consent and the local command queue before exercising SSR links.
  await page.waitForFunction(() => "gtag" in window);
}

function demo(page: Page) {
  const board = page.locator("#probelektion");
  const press = (name: string | RegExp) =>
    board.getByRole("button", { name, exact: true }).click();
  const offer = board.getByRole("link", { name: "Zum Kurs" });
  return {
    press,
    async lashToFinalCheck() {
      for (const name of [
        "Isolierpinzette",
        "Wimper 2, frei",
        "Einzelwimper",
        "Kleber aufnehmen",
        "Auf die Modellwimper setzen",
        "Pinzetten lösen",
      ])
        await press(name);
      await expect(board.getByText(/Übungsmodell · 6 \/ 6/)).toBeVisible();
    },
    async solveMia() {
      for (const name of [
        "Mias Styling",
        "In der Mitte am längsten",
        "Zu Mias Nachricht",
        /Danke fürs Melden/,
        "Zum Auffülltermin",
        /Mittig betont/,
      ])
        await press(name);
    },
    async visitOffer() {
      await offer.click();
      await expect(page).toHaveURL(/\/weiterbildung#buchen$/);
      await expect(page.locator("#buchen")).toBeInViewport();
    },
  };
}

test("Von der Startseite über die fertige Wimper zum Preis und in die Buchung", async ({
  page,
}) => {
  await openPage(page, "/?gclid=synthetic-test&email=private%40example.test");
  const practice = demo(page);
  await practice.press("Wimper setzen");
  await practice.lashToFinalCheck();
  expect(await adsActions(page)).toEqual([]);
  await practice.press("Trennung prüfen");
  await expect.poll(() => adsActions(page)).toEqual(["swv_lash_complete"]);
  await practice.visitOffer();
  const actions = ["swv_lash_complete", "swv_demo_offer"];
  await expect.poll(() => adsActions(page)).toEqual(actions);
  await page
    .locator("#buchen")
    .getByRole("link", { name: "Kurs buchen" })
    .click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByLabel("Vorname")).toBeEditable();
  await expect
    .poll(() => adsActions(page))
    .toEqual([...actions, "swv_checkout_open"]);
  const locations = await page.evaluate(() => {
    type Command = [string, string, { page_location: string }];
    const queue =
      (window as Window & { dataLayer?: Command[] }).dataLayer ?? [];
    return queue
      .filter(([type]) => type === "config" || type === "event")
      .map(([, , parameters]) => parameters.page_location);
  });
  const origin = new URL(page.url()).origin;
  expect(locations).toEqual([
    origin + "/?gclid=synthetic-test",
    origin + "/",
    origin + "/weiterbildung",
    origin + "/checkout",
  ]);
  expect(await analyticsEvents(page)).toMatchObject([
    { name: "lash_started" },
    { name: "lash_completed" },
    { name: "lash_offer_reached" },
    { name: "checkout_cta_clicked", data: { via: "price/linked" } },
    {
      name: "checkout_opened",
      data: { path: "home/lash", via: "price/linked" },
    },
  ]);
});

test("Auf der Kursseite zählt der Vergleich und die Ankernavigation aus Mias Zusammenfassung", async ({
  page,
}) => {
  await openPage(page, "/weiterbildung");
  const practice = demo(page);
  await practice.solveMia();
  expect(await adsActions(page)).toEqual([]);
  await practice.press("Beide Looks vergleichen");
  await expect.poll(() => adsActions(page)).toEqual(["swv_mia_complete"]);
  await practice.visitOffer();
  await expect
    .poll(() => adsActions(page))
    .toEqual(["swv_mia_complete", "swv_demo_offer"]);
});

test("Beide Demos zählen unabhängig und nur einmal im Tab, auch bei Wiederholung und Reload", async ({
  page,
}) => {
  await openPage(page, "/weiterbildung");
  const practice = demo(page);
  await practice.lashToFinalCheck();
  await practice.press("Trennung prüfen");
  await practice.solveMia();
  await practice.press("Beide Looks vergleichen");
  await practice.press("Wimper setzen");
  await practice.press("Schritt zurück");
  await practice.press("Trennung prüfen");
  await page
    .locator("#inhalte")
    .getByRole("link", { name: "Zum Preis" })
    .click();
  await expect(page.locator("#buchen")).toBeInViewport();
  expect(await adsActions(page)).toEqual([
    "swv_lash_complete",
    "swv_mia_complete",
  ]);
  await practice.visitOffer();
  await practice.press("Mias Styling");
  await practice.visitOffer();
  await expect
    .poll(() => adsActions(page))
    .toEqual(["swv_lash_complete", "swv_mia_complete", "swv_demo_offer"]);
  await expect
    .poll(() => analyticsEvents(page))
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "lash_offer_reached" }),
        expect.objectContaining({
          name: "mia_offer_reached",
          data: { path: "detail/both", via: "unknown/linked" },
        }),
      ]),
    );
  // Reload clears the page's native queue while keeping the tab's markers.
  await page.reload();
  await page.waitForFunction(() => "gtag" in window);
  await practice.solveMia();
  await practice.press("Beide Looks vergleichen");
  await practice.press("Wimper setzen");
  await practice.lashToFinalCheck();
  await practice.press("Trennung prüfen");
  await practice.visitOffer();
  expect(await adsActions(page)).toEqual([]);
});

test("Direkteinstieg beim Preis oder Checkout erzeugt keine Klicks", async ({
  page,
}) => {
  await openPage(page, "/weiterbildung?gclid=synthetic-test#buchen");
  await expect(page.locator("#buchen")).toBeInViewport();
  expect(await adsActions(page)).toEqual([]);
  await page.goto("/checkout");
  await expect(page.getByLabel("Vorname")).toBeEditable();
  expect(await adsActions(page)).toEqual([]);
});

for (const source of ["navigation", "detail"]) {
  test(`Echte Buchungsnavigation über ${source} zählt erst im Checkout`, async ({
    page,
  }) => {
    await openPage(page, "/weiterbildung");
    const link = page.locator(`a[data-funnel-checkout="${source}"]`);
    await link.hover();
    expect(await adsActions(page)).toEqual([]);
    await link.click();
    await expect(page.getByLabel("Vorname")).toBeEditable();
    await expect.poll(() => adsActions(page)).toEqual(["swv_checkout_open"]);
    expect(await analyticsEvents(page)).toMatchObject([
      { name: "checkout_cta_clicked" },
      {
        name: "checkout_opened",
        data: { path: "detail/none", via: source + "/unlinked" },
      },
    ]);
    await page.reload();
    await expect(page.getByLabel("Vorname")).toBeEditable();
    expect(await adsActions(page)).toEqual([]);
  });
}

for (const consent of [
  { analytics: true, marketing: false },
  { analytics: false, marketing: true },
  { analytics: false, marketing: false },
]) {
  test(`Mias Demo mit Statistik ${consent.analytics} und Ads ${consent.marketing}`, async ({
    page,
  }) => {
    await openPage(page, "/weiterbildung", consent);
    const practice = demo(page);
    await practice.solveMia();
    await practice.press("Beide Looks vergleichen");
    await practice.visitOffer();
    const expected = consent.marketing
      ? ["swv_mia_complete", "swv_demo_offer"]
      : [];
    await expect.poll(() => adsActions(page)).toEqual(expected);
    if (consent.analytics) {
      await expect
        .poll(() => analyticsEvents(page))
        .toMatchObject([
          { name: "mia_started" },
          { name: "mia_completed" },
          { name: "mia_offer_reached", data: { path: "detail/mia" } },
        ]);
    } else {
      expect(await analyticsEvents(page)).toEqual([]);
    }
  });
}
