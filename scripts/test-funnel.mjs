// Run with node scripts/test-funnel.mjs [--regression] [Playwright options].
// The temporary app never receives real credentials, a legal release or a
// payment backend. No mock routes or test switches enter the deployed app.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import { once } from "node:events";
import { join, resolve } from "node:path";

const listener = createServer().listen(0, "127.0.0.1");
await once(listener, "listening");
const { port } = listener.address();
await new Promise((done) => listener.close(done));
const root = mkdtempSync(join(tmpdir(), "swv-funnel-"));
const origin = `http://127.0.0.1:${port}`;
const regression = process.argv.includes("--regression");
const routes = [
  "/",
  "/weiterbildung",
  "/kontakt",
  "/checkout",
  "/zahlung-erfolgreich",
];
if (regression) {
  routes.push(
    "/cookie-einstellungen",
    "/aufgaben",
    "/login",
    "/zertifikat/pruefen",
    "/kooperationen",
  );
}
const actions = [
  "lash_complete",
  "mia_complete",
  "demo_offer",
  "checkout_open",
  "identity_complete",
  "billing_complete",
  "payment_ready",
  "course_inquiry",
];

try {
  for (const file of [
    "src",
    "public",
    "tests/e2e",
    "scripts/legal-text-files.json",
    "scripts/legal-text-environment.json",
    "package.json",
    "tsconfig.json",
    "next.config.ts",
    "postcss.config.mjs",
    "playwright.config.ts",
  ]) {
    cpSync(file, join(root, file), { recursive: true });
  }
  symlinkSync(resolve("node_modules"), join(root, "node_modules"), "junction");

  writeFileSync(
    join(root, "src/lib/server/catalog.ts"),
    `
    import { COURSE_OFFER } from "@/data/offer";
    export async function getPublicProduct() {
      return { ...COURSE_OFFER, name: "Testkurs", available: true };
    }
    export async function requireStripeProduct() {
      throw new Error("Keine Zahlungen im Browsertest");
    }
  `,
  );
  // Supply an installed font to next/font instead of requesting Google CSS.
  writeFileSync(
    join(root, "fonts.cjs"),
    `
    const file = require.resolve("next/dist/next-devtools/server/font/geist-latin.woff2");
    module.exports = new Proxy({}, {
      get: () => '/* latin */\\n@font-face { font-family: Test; src: url(' + file + ') format("woff2"); }',
    });
  `,
  );
  writeFileSync(
    join(root, "isolated.config.ts"),
    `
    import base from "./playwright.config";
    export default {
      ...base,
      testMatch: "${regression ? "**/{consent,public,practice}.spec.ts" : "**/funnel-*.spec.ts"}",
      globalSetup: "./warmup.cjs",
      reporter: "list",
      workers: 2,
      webServer: {
        command: "node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port ${port}",
        url: "${origin}",
        reuseExistingServer: false,
        timeout: 120000,
      },
    };
  `,
  );
  // Compile the client routes before measuring SPA transitions. The first
  // Webpack compilation during a test can force a development-only reload.
  writeFileSync(
    join(root, "warmup.cjs"),
    `module.exports = async () => {
      for (const route of ${JSON.stringify(routes)}) {
        const response = await fetch("${origin}" + route, { redirect: "error" });
        if (!response.ok) throw new Error(route + ": " + response.status);
        await response.text();
      }
    };`,
  );

  const result = spawnSync(
    process.execPath,
    [
      "node_modules/@playwright/test/cli.js",
      "test",
      "--config",
      "isolated.config.ts",
      ...process.argv
        .slice(2)
        .filter((argument) => argument !== "--regression"),
    ],
    {
      cwd: root,
      stdio: "inherit",
      env: {
        HOME: process.env.HOME,
        PATH: process.env.PATH,
        PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH,
        PLAYWRIGHT_BASE_URL: origin,
        SWV_FUNNEL_FIXTURE: "1",
        NEXT_TELEMETRY_DISABLED: "1",
        NEXT_FONT_GOOGLE_MOCKED_RESPONSES: join(root, "fonts.cjs"),
        NEXT_PUBLIC_SITE_URL: origin,
        NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_placeholder",
        NEXT_PUBLIC_COOKIE_CONSENT_VERSION: "cookies-2026-12-22",
        CHECKOUT_CONSENT_VERSION: "checkout-test",
        ...Object.fromEntries(
          actions.map((action) => [
            `NEXT_PUBLIC_GOOGLE_ADS_${action.toUpperCase()}_LABEL`,
            `test_swv_${action}`,
          ]),
        ),
      },
    },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(root, { recursive: true, force: true });
}
