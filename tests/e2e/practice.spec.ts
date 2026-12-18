import { expect, test, type Locator, type Page } from "@playwright/test";
import { LESSONS } from "../../src/data/course";
import { getPractice, type PracticeTask } from "../../src/data/practice";
import {
  CONSENT_COOKIE,
  cookieConsentVersion,
  serializePrivacyConsent,
} from "../../src/lib/privacy-consent";

test.beforeEach(async ({ context, baseURL }) => {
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

async function applyExtension(board: Locator) {
  for (const name of [
    "Isolierpinzette",
    "Wimper 2, frei",
    "Einzelwimper",
    "Kleber aufnehmen",
    "Auf die Modellwimper setzen",
    "Pinzetten lösen",
    "Trennung prüfen",
  ]) {
    await board.getByRole("button", { name, exact: true }).click();
  }
}

async function answer(board: Locator, task: PracticeTask) {
  switch (task.kind) {
    case "sort":
      for (const n of task.solution)
        await board
          .getByRole("button", { name: task.bins[n], exact: true })
          .click();
      break;
    case "match":
      for (const n of task.solution)
        await board
          .getByRole("button", { name: task.descriptions[n], exact: true })
          .click();
      break;
    case "gap":
      await board.getByRole("button", { name: "Erster Termin" }).click();
      await board.getByRole("button", { name: "Heute" }).click();
      await board.getByRole("button", { name: "Zone 4", exact: true }).click();
      break;
    case "application":
      await applyExtension(board);
      break;
    case "chat":
      for (const [index, answer] of task.solution.entries()) {
        const message = task.messages[index];
        await expect(
          board.getByText(message.text, { exact: true }),
        ).toBeVisible();
        await board
          .getByRole("button", {
            name: message.replies[answer].text,
            exact: true,
          })
          .click();
      }
      await expect(
        board.getByText(task.closing, { exact: true }),
      ).toBeVisible();
      break;
    case "choice":
    case "select":
    case "order":
      for (const index of task.solution) {
        await board
          .getByRole("button", { name: task.options[index], exact: true })
          .click();
      }
      break;
    case "map":
      for (const [i, level] of task.solution.entries()) {
        const delta = level - task.start[i];
        const action = delta > 0 ? "verlängern" : "kürzen";
        const button = board.getByRole("button", {
          name: `Zone ${i + 1} ${action}`,
        });
        for (let n = 0; n < Math.abs(delta); n++) await button.click();
        await expect(
          board.getByLabel(`Zone ${i + 1}`, { exact: true }),
        ).toHaveText(String(level));
      }
      break;
    case "isolate":
      await board
        .getByRole("button", { name: `Wimper ${task.solution[0] + 1}, frei` })
        .click();
      break;
    case "angle":
    case "climate":
      for (const [i, value] of task.solution.entries()) {
        const name =
          task.kind === "angle"
            ? "Neigung"
            : ["Raumtemperatur", "Luftfeuchte"][i];
        const slider = board.getByRole("slider", { name });
        await slider.fill(String(value));
        await expect(slider).toHaveValue(String(value));
      }
      break;
  }
}

async function checkLayout(page: Page) {
  // overflow-x-hidden can hide clipped controls from a document-width check.
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    const elements = document.querySelectorAll(
      "main :is(h2, p, fieldset, button, input)",
    );
    return [root, ...elements]
      .filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        return (
          left < -1 ||
          right > root.clientWidth + 1 ||
          element.scrollWidth > element.clientWidth + 1
        );
      })
      .map(
        (element) => `${element.tagName} ${element.textContent?.slice(0, 60)}`,
      );
  });
  expect(overflow).toEqual([]);
}

test("Direktlink, Aufgabenwahl und Neuladen behalten die richtige Aufgabe", async ({
  page,
}) => {
  const response = await page.goto("/aufgaben?aufgabe=8");
  test.skip(
    response?.status() === 404,
    "Die Aufgabenvorschau ist nur im Entwicklungsmodus verfügbar.",
  );
  const picker = page.getByRole("combobox", { name: "Aufgabe auswählen" });
  await expect(
    page.getByRole("heading", { name: "Eine Wimper setzen" }),
  ).toBeVisible();
  await expect(picker).toHaveValue("7");
  await expect
    .poll(() => picker.evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThan(100);
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect(page).toHaveURL(/\/aufgaben\?aufgabe=9#auswahl$/);
  await page.reload();
  await expect(picker).toHaveValue("8");
  const direct = page.getByRole("link", { name: /Eine Wimper setzen/ });
  await expect(direct).toHaveAttribute("href", "?aufgabe=8#auswahl");
  await direct.click();
  await expect(picker).toHaveValue("7");
  await expect(picker).toBeInViewport();
  await picker.selectOption("0");
  await expect(page).toHaveURL(/\/aufgaben\?aufgabe=1#auswahl$/);
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcher Look passt zu Mia?" }),
  ).toBeVisible();
  await page.goto("/aufgaben?aufgabe=999");
  await expect(picker).toHaveValue("0");
});

test("Vorschau – alle 28 Praxisaufgaben mit Feedback ohne gespeicherten Fortschritt", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const saves: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/practice/"))
      saves.push(request.url());
  });
  const response = await page.goto("/aufgaben");
  test.skip(
    response?.status() === 404,
    "Die Aufgabenvorschau ist nur im Entwicklungsmodus verfügbar.",
  );
  expect(response?.ok()).toBe(true);
  const tasks = LESSONS.flatMap(({ position }) => getPractice(position).tasks);
  expect(tasks).toHaveLength(28);
  const picker = page.getByRole("combobox", { name: "Aufgabe auswählen" });
  const check = page.getByRole("button", { name: "Antwort prüfen" });
  const next = page.getByRole("button", { name: "Nächste Aufgabe" });
  const feedback = page.getByRole("status", { name: "Rückmeldung" });

  for (const [index, task] of tasks.entries()) {
    await test.step(task.title, async () => {
      await expect(picker).toHaveValue(String(index));
      const board = page.getByRole("group", { name: task.title, exact: true });
      await expect(board).toBeVisible();
      await checkLayout(page);
      if (index === 0 && task.kind === "order") {
        await expect(check).toBeDisabled();
        for (const n of [...task.solution].reverse()) {
          await board.getByRole("button", { name: task.options[n] }).click();
        }
        await check.click();
        await expect(feedback).toContainText(task.hint);
        await expect(next).toBeHidden();
        await page
          .getByRole("button", { name: "Aufgabe zurücksetzen" })
          .click();
        await expect(check).toBeDisabled();
      }
      await answer(board, task);
      await check.click();
      await expect(feedback).toContainText(task.lesson);
      await checkLayout(page);
      await next.click();
    });
  }

  await expect(
    page.getByRole("heading", { name: "Welcher Look passt zu Mia?" }),
  ).toBeVisible();
  expect(saves).toEqual([]);
});

test("Fehlversuche geben eine direkte Hilfestellung und lassen den bisherigen Schritt bestehen", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/weiterbildung#probelektion");
  const board = page.locator("#probelektion");
  const step = (name: string) =>
    board.getByRole("button", { name, exact: true });
  for (const [wrong, right] of [
    ["Greifpinzette", "Isolierpinzette"],
    ["Wimper 3, mit Extension", "Wimper 2, frei"],
    ["Fächer", "Einzelwimper"],
    ["Direkt setzen", "Kleber aufnehmen"],
    ["Auf den Modellrand setzen", "Auf die Modellwimper setzen"],
    ["Mehr Kleber", "Pinzetten lösen"],
    ["Nächste Wimper", "Trennung prüfen"],
  ]) {
    await step(wrong).click();
    await expect(step(wrong)).toHaveAttribute("data-result", "wrong");
    await expect(step(right)).toHaveAttribute("data-result", "hint");
    await expect(
      board.getByText("Noch nicht ganz", { exact: true }),
    ).toBeInViewport();
    await step(right).click();
    await expect(board.locator("[data-result=wrong]")).toHaveCount(0);
  }
  await expect(
    board.getByRole("heading", { name: "Deine erste Wimper sitzt!" }),
  ).toBeVisible();
});

for (const path of ["/", "/weiterbildung"]) {
  test("Probelektionen und Kursbuchung auf " + path, async ({ page }) => {
    await page.goto(path);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveCount(1);
    await main.getByRole("link", { name: "Wimper setzen" }).click();
    const board = page.locator("#probelektion");
    await applyExtension(board);
    await expect(
      board.getByRole("heading", { name: "Deine erste Wimper sitzt!" }),
    ).toBeVisible();
    if ((page.viewportSize()?.width ?? 1280) < 768) {
      const overview = board.getByRole("button", {
        name: "Alle sechs Schritte geschafft",
      });
      await expect(overview).toHaveAttribute("aria-expanded", "false");
      await overview.click();
      await expect(overview).toHaveAttribute("aria-expanded", "true");
      await board
        .getByRole("button", { name: "Mias Styling ausprobieren" })
        .click();
    } else {
      await board
        .getByRole("button", { name: "Mias Styling", exact: true })
        .click();
    }
    await expect(
      board.getByRole("button", { name: "Mias Styling", exact: true }),
    ).toBeInViewport();
    await board
      .getByRole("button", { name: "In der Mitte am längsten" })
      .click();
    await board.getByRole("button", { name: "Zu Mias Nachricht" }).click();
    await expect(
      board.getByRole("img", { name: /kleine Lücke/ }),
    ).toBeVisible();
    await board.getByRole("button", { name: "Wimper setzen" }).click();
    await board.getByRole("link", { name: "Zum Kurs" }).click();
    await expect(page).toHaveURL(/weiterbildung#buchen$/);
    await expect(page.locator("#inhalte details")).toHaveCount(7);
    await page
      .locator("#buchen")
      .getByRole("link", { name: "Kurs buchen" })
      .click();
    await expect(page).toHaveURL(/checkout$/);
  });
}
