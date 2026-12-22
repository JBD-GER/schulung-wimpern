import { expect, test } from "@playwright/test";
import { adsActions, analyticsEvents, setupFunnelTest } from "./funnel-fixture";

test.skip(
  process.env.SWV_FUNNEL_FIXTURE !== "1",
  "Isoliertes Tracking-Setup erforderlich",
);

test("Erst die gespeicherte Kursanfrage zählt, auch bei erneutem Versand nur einmal", async ({
  page,
}) => {
  await setupFunnelTest(page);
  let responseStatus = 201;
  let requests = 0;
  await page.route("**/api/contact", async (route) => {
    requests++;
    await route.fulfill({
      status: responseStatus,
      json: {
        ok: responseStatus < 400,
        message: `Testantwort ${requests}`,
      },
    });
  });
  await page.goto("/kontakt");
  await page.waitForFunction(() => "gtag" in window);
  const form = page.locator("form").filter({ has: page.getByRole("combobox") });
  async function submit(topic: string, status: number) {
    responseStatus = status;
    const next = requests + 1;
    await form.getByLabel("Dein Name").fill("Test Besuch");
    await form.getByLabel("E-Mail-Adresse").fill("test@example.test");
    await form.getByRole("combobox").selectOption(topic);
    await form
      .getByLabel("Deine Nachricht")
      .fill("Isolierter Test ohne Versand");
    await form.getByRole("checkbox").check();
    await form.getByRole("button", { name: "Nachricht senden" }).click();
    await expect(form.getByText(`Testantwort ${next}`)).toBeVisible();
  }
  await submit("access", 201);
  await submit("course", 200);
  await submit("course", 503);
  expect(await adsActions(page)).toEqual([]);
  expect(await analyticsEvents(page)).toEqual([]);
  await submit("course", 201);
  await expect.poll(() => adsActions(page)).toEqual(["swv_course_inquiry"]);
  await submit("course", 201);
  expect(await adsActions(page)).toEqual(["swv_course_inquiry"]);
  expect(await analyticsEvents(page)).toMatchObject([
    { name: "course_inquiry_received" },
  ]);
});
