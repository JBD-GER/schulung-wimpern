import { expect, test, type Page } from "@playwright/test";
import { adsActions, analyticsEvents, setupFunnelTest } from "./funnel-fixture";

test.skip(
  process.env.SWV_FUNNEL_FIXTURE !== "1",
  "Isoliertes Tracking-Setup erforderlich",
);

const amounts = {
  regular: {
    subtotal: 14900,
    discount: 0,
    tax: 2379,
    total: 14900,
    conversionValueCents: 12521,
  },
  discounted: {
    subtotal: 14900,
    discount: 2980,
    tax: 1903,
    total: 11920,
    conversionValueCents: 10017,
  },
};
const conversionId = "start_0123456789abcdef0123456789abcdef";

// Exercise the installed Stripe React adapter. Only its Stripe.js dependency
// is replaced. A mounted test element waits for an explicit event.
async function mockStripe(page: Page) {
  await page.addInitScript((prices) => {
    const Stripe = () => ({
      elements() {},
      createToken() {},
      createPaymentMethod() {},
      confirmCardPayment() {},
      initCheckoutElementsSdk({
        clientSecret,
      }: {
        clientSecret: keyof typeof prices;
      }) {
        const price = prices[clientSecret];
        const session = {
          canConfirm: true,
          currency: "eur",
          discountAmounts: price.discount
            ? [{ promotionCode: "TEST20", percentOff: 20 }]
            : null,
          total: {
            subtotal: { minorUnitsAmount: price.subtotal },
            discount: { minorUnitsAmount: price.discount },
            taxInclusive: { minorUnitsAmount: price.tax },
            total: { minorUnitsAmount: price.total },
          },
        };
        let invalid = true;
        return {
          on() {},
          loadActions: async () => ({
            type: "success",
            actions: {
              getSession: () => session,
              updateBillingAddress: async () => ({
                type: "success",
                session,
              }),
              validateElements: async () => {
                if (!invalid) return { type: "success", session };
                invalid = false;
                return {
                  type: "error",
                  error: {
                    message: "Testeingabe fehlt",
                    validation_errors: [],
                  },
                };
              },
              confirm: async () => ({
                type: "error",
                error: { message: "Testzahlung abgelehnt" },
              }),
            },
          }),
          createPaymentElement() {
            const element = document.createElement("div");
            return {
              mount(node: HTMLElement) {
                node.append(element);
              },
              destroy() {
                element.remove();
              },
              on(event: string, callback: EventListener) {
                element.addEventListener(event, callback);
                element.dataset[event] = "true";
              },
              off(event: string, callback: EventListener) {
                element.removeEventListener(event, callback);
                delete element.dataset[event];
              },
            };
          },
        };
      },
    });
    Object.assign(Stripe, { version: "dahlia" });
    Object.assign(window, { Stripe });
  }, amounts);
  await page.route("**/api/checkout/intent", (route) =>
    route.fulfill({ status: 201, json: { ok: true, ready: true } }),
  );
  await page.route("**/api/checkout/intent/session", (route) => {
    const key =
      route.request().postDataJSON().promotionCode === "TEST20"
        ? "discounted"
        : "regular";
    return route.fulfill({
      status: 201,
      json: {
        clientSecret: key,
        sessionId: "cs_test_" + key,
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
        product: {
          name: "Testkurs",
          unitAmount: 14900,
          currency: "eur",
          taxBehavior: "inclusive",
          available: true,
        },
        totals: {
          status: "ready",
          currency: "eur",
          taxBehavior: "inclusive",
          conversionId,
          ...amounts[key],
        },
      },
    });
  });
}

const billingActions = ["swv_identity_complete", "swv_billing_complete"];
async function openForm(page: Page, company = false) {
  await setupFunnelTest(page);
  await mockStripe(page);
  if (company) {
    await page.route("**/api/auth/session", (route) =>
      route.fulfill({
        json: {
          authenticated: true,
          emailVerified: true,
          user: {
            firstName: "Test",
            lastName: "Besuch",
            email: "test@example.test",
          },
        },
      }),
    );
  }
  await page.goto("/checkout");
  await page.waitForFunction(() => "gtag" in window);
  const click = (name: RegExp) => page.getByRole("button", { name }).click();
  if (company) {
    await click(/Mit diesem Konto fortfahren/);
  } else {
    await page.getByLabel(/^Vorname/).fill("Test");
    await page.getByLabel(/^Nachname/).fill("Besuch");
    await page.getByLabel(/^E-Mail-Adresse/).fill("test@example.test");
    await page.getByLabel(/^Passwort festlegen/).fill("Testpasswort9!");
    await page.getByLabel(/^Passwort wiederholen/).fill("Testpasswort9!");
    await click(/Weiter zu den Rechnungsdaten/);
  }
  if (company) {
    await page.getByRole("radio", { name: "Unternehmen" }).check();
    await page.getByLabel(/^Firmenname/).fill("Musterfirma");
  }
  await click(/Zur sicheren Zahlung/);
  await expect(
    page.getByText("Bitte gib Straße und Hausnummer ein."),
  ).toBeVisible();
  expect(await adsActions(page)).toEqual(["swv_identity_complete"]);
  await page.getByLabel(/^Straße und Hausnummer/).fill("Musterweg 1");
  await page.getByLabel(/^Postleitzahl/).fill("10115");
  await page.getByLabel(/^Ort/).fill("Berlin");
  await click(/Zur sicheren Zahlung/);
  for (const id of ["terms", "privacy-notice", "early-access"])
    await page.locator("#" + id).check();
  await click(/Sichere Zahlung öffnen/);
  const element = page.locator('[data-ready="true"][data-loaderror="true"]');
  await expect(element).toBeAttached();
  expect(await adsActions(page)).toEqual(billingActions);
  expect(await analyticsEvents(page)).toMatchObject([
    { name: "checkout_identity_completed", data: { path: "unknown/unknown" } },
    { name: "checkout_billing_completed" },
    { name: "checkout_payment_form_opened" },
  ]);
  return element;
}

test("Direktbuchung mit Firmenrechnung und Ladefehler endet vor dem Bereitschaftssignal", async ({
  page,
}) => {
  const element = await openForm(page, true);
  await element.dispatchEvent("loaderror");
  await expect(
    page.getByRole("link", { name: "Zahlungsmethoden neu laden" }),
  ).toBeVisible();
  expect(await adsActions(page)).toEqual(billingActions);
  expect((await analyticsEvents(page)).at(-1)).toMatchObject({
    name: "checkout_payment_methods_load_error",
  });
});

test("Rabatt und erneutes Laden erzeugen kein zweites Bereitschaftssignal, Ablehnung zählt nur als Zahlungsstart", async ({
  page,
}) => {
  const element = await openForm(page);
  await element.dispatchEvent("ready");
  const readyActions = [...billingActions, "swv_payment_ready"];
  expect(await adsActions(page)).toEqual(readyActions);
  await page.getByRole("textbox", { name: "Rabattcode" }).fill("TEST20");
  await page.getByRole("button", { name: "Code anwenden" }).click();
  await expect(page.getByText(/Code „TEST20“ ist aktiv/)).toBeVisible();
  await element.dispatchEvent("ready");
  const order = page.getByRole("button", {
    name: "Zahlungspflichtig bestellen",
  });
  await order.click();
  await expect(page.getByText("Testeingabe fehlt")).toBeVisible();
  expect(await adsActions(page)).toEqual(readyActions);
  await order.click();
  await expect(page.getByText("Testzahlung abgelehnt")).toBeVisible();
  expect((await analyticsEvents(page)).slice(3)).toMatchObject([
    { name: "checkout_payment_ready" },
    { name: "checkout_payment_error" },
    { name: "checkout_payment_submitted" },
    { name: "checkout_payment_error" },
  ]);
  expect(await adsActions(page)).toEqual([
    ...readyActions,
    "AW-17687107752/mBgxCKulnM8dEKix7_FB",
  ]);
  const start = await page.evaluate(() => {
    type Command = [string, string, unknown];
    return (window as Window & { dataLayer?: Command[] }).dataLayer
      ?.filter((command) => command[1] === "conversion")
      .at(-1)?.[2];
  });
  expect(start).toMatchObject({
    transaction_id: conversionId,
    value: 100.17,
    currency: "EUR",
  });
});

test("Erst die bestätigte Bestellung zählt, die erneute Anzeige nach dem Dashboard bleibt ohne Kauf", async ({
  page,
}) => {
  await setupFunnelTest(page);
  await page.addInitScript(() => {
    // Simulate gtag processing the command before the dashboard redirect.
    Object.assign(window, {
      gtag(type: string, name: string, payload: { event_callback?(): void }) {
        if (type !== "event" || name !== "conversion") return;
        const recorded = JSON.parse(
          sessionStorage.getItem("test:receipts") ?? "[]",
        );
        sessionStorage.setItem(
          "test:receipts",
          JSON.stringify([...recorded, payload]),
        );
        payload.event_callback?.();
      },
    });
  });
  const receipts = () =>
    page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("test:receipts") ?? "[]"),
    );
  const order = {
    transactionId: "50000000-0000-4000-8000-000000000007",
    amountTotal: 14900,
    taxAmount: 2379,
    conversionValueCents: 12521,
    productName: "Testkurs",
    currency: "eur",
  };
  let status = "pending";
  await page.route("**/api/checkout/intent/complete", (route) =>
    route.fulfill({ json: { status, order, message: "Teststatus " + status } }),
  );
  await page.route("**/dashboard**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<main>Test-Dashboard</main>",
    }),
  );
  const url =
    "/zahlung-erfolgreich?session_id=cs_test_receipt&email=private%40example.test";
  await page.goto("/zahlung-erfolgreich");
  await expect(
    page.getByText(/Zahlungsbestätigung ist unvollständig/),
  ).toBeVisible();
  expect(await receipts()).toEqual([]);
  await page.goto(url);
  await expect(page.getByText("Teststatus pending")).toBeVisible();
  expect(await receipts()).toEqual([]);
  status = "active";
  await expect(page.getByText("Test-Dashboard")).toBeVisible({
    timeout: 10000,
  });
  await page.goto(url);
  await expect(page.getByLabel("Bestellbestätigung")).toBeVisible();
  const events = await receipts();
  expect(events).toMatchObject([
    {
      send_to: "AW-17687107752/CYkbCMihnM8dEKix7_FB",
      transaction_id: order.transactionId,
      currency: "EUR",
      value: 125.21,
    },
  ]);
  expect(JSON.stringify(events)).not.toMatch(/cs_test|private|session_id/);
});
