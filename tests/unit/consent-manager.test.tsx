import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const googleAds = vi.hoisted(() => ({
  retryConversions: vi.fn(),
  syncConsent: vi.fn(),
}));

vi.mock("@vercel/analytics/react", () => ({
  Analytics: () => <div data-testid="vercel-analytics" />,
}));
vi.mock("@/lib/client/analytics", () => ({
  trackEvent: vi.fn(),
  analyticsEntry: vi.fn(),
  resetAnalyticsVisit: vi.fn(),
}));
vi.mock("@/lib/client/google-ads", () => ({
  retryPendingGoogleAdsConversions: googleAds.retryConversions,
  syncGoogleAdsConsent: googleAds.syncConsent,
}));

import {
  ConsentManager,
  protectAnalyticsEvent,
} from "@/components/privacy/consent-manager";

import {
  readBrowserPrivacyConsent,
  serializePrivacyConsent,
} from "@/lib/privacy-consent";

const version = "cookies-2026-07-21";

function mockReceipt(analytics: boolean, marketing: boolean) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
    const consent = {
      version,
      analytics,
      marketing,
      necessary: true as const,
      updatedAt: new Date().toISOString(),
    };
    document.cookie = `swv_consent=${encodeURIComponent(serializePrivacyConsent(consent))}; Path=/`;
    return Response.json({ consent });
  });
}

describe("ConsentManager", () => {
  beforeEach(() => {
    cleanup();
    document.cookie = "swv_consent=; Max-Age=0; Path=/";
    vi.restoreAllMocks();
    googleAds.retryConversions.mockReset().mockResolvedValue(0);
    googleAds.syncConsent.mockReset().mockResolvedValue(true);
  });

  it("lädt Statistik vor einer Einwilligung nicht und bietet gleichwertige Ablehnung", async () => {
    render(
      <ConsentManager version="cookies-2026-07-21">
        <main>Website</main>
      </ConsentManager>,
    );

    expect(
      await screen.findByRole("heading", { name: "Deine Privatsphäre" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("vercel-analytics")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Nur notwendige" }),
    ).toBeInTheDocument();
  });

  it("lädt Vercel Analytics erst nach protokollierter Zustimmung", async () => {
    mockReceipt(true, true);
    render(
      <ConsentManager version="cookies-2026-07-21">
        <main>Website</main>
      </ConsentManager>,
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Alle akzeptieren" }),
    );

    await waitFor(() =>
      expect(screen.getByTestId("vercel-analytics")).toBeInTheDocument(),
    );
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/privacy/consent",
      expect.objectContaining({ method: "POST" }),
    );
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/privacy/consent",
      expect.objectContaining({
        body: JSON.stringify({
          analytics: true,
          marketing: true,
          version: "cookies-2026-07-21",
        }),
      }),
    );
    await waitFor(() =>
      expect(googleAds.syncConsent).toHaveBeenCalledWith(
        expect.objectContaining({ marketing: true }),
      ),
    );
    await waitFor(() =>
      expect(googleAds.retryConversions).toHaveBeenCalledOnce(),
    );

    window.dispatchEvent(new Event("online"));

    await waitFor(() =>
      expect(googleAds.retryConversions).toHaveBeenCalledTimes(2),
    );
  });

  it("verlangt eine aktive Entscheidung und startet nach einem Fehler kein Tracking", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    render(
      <ConsentManager version={version}>
        <main>Website</main>
      </ConsentManager>,
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Alle akzeptieren" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByTestId("vercel-analytics")).not.toBeInTheDocument();
    expect(googleAds.syncConsent).not.toHaveBeenCalledWith(
      expect.objectContaining({ marketing: true }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Nur notwendige" }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(readBrowserPrivacyConsent(version)).toMatchObject({
      analytics: false,
      marketing: false,
    });
  });

  it.each([
    { option: "Anonyme Statistik", analytics: true, marketing: false },
    { option: "Google Ads", analytics: false, marketing: true },
  ])(
    "aktiviert mit der Auswahl $option nur den gewählten Dienst",
    async ({ option, analytics, marketing }) => {
      mockReceipt(analytics, marketing);
      render(
        <ConsentManager version={version}>
          <main>Website</main>
        </ConsentManager>,
      );
      fireEvent.click(
        await screen.findByRole("button", { name: "Auswahl anpassen" }),
      );
      for (const checkbox of screen.getAllByRole("checkbox"))
        expect(checkbox).not.toBeChecked();
      fireEvent.click(screen.getByRole("checkbox", { name: option }));
      fireEvent.click(
        screen.getByRole("button", { name: "Auswahl speichern" }),
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(!!screen.queryByTestId("vercel-analytics")).toBe(analytics);
      expect(googleAds.syncConsent).toHaveBeenLastCalledWith(
        expect.objectContaining({ analytics, marketing }),
      );
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/privacy/consent",
        expect.objectContaining({
          body: JSON.stringify({ analytics, marketing, version }),
        }),
      );
    },
  );

  it("übernimmt einen Widerruf in einem anderen Tab beim erneuten Anzeigen", async () => {
    mockReceipt(true, true);
    render(
      <ConsentManager version={version}>
        <main>Website</main>
      </ConsentManager>,
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Alle akzeptieren" }),
    );
    await screen.findByTestId("vercel-analytics");
    document.cookie = "swv_consent=; Max-Age=0; Path=/";
    fireEvent(window, new Event("pageshow"));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByTestId("vercel-analytics")).toBeNull();
    expect(googleAds.syncConsent).toHaveBeenLastCalledWith(null);
  });

  it("blockiert private Seitenaufrufe und anonymisiert erlaubte Funnel-Ereignisse", () => {
    expect(
      protectAnalyticsEvent({
        type: "pageview",
        url: "https://example.test/dashboard?user=secret",
      }),
    ).toBeNull();
    expect(
      protectAnalyticsEvent({
        type: "event",
        url: "https://example.test/admin?user=secret",
      }),
    ).toBeNull();
    expect(
      protectAnalyticsEvent({
        type: "event",
        url: "https://example.test/checkout?session_id=secret#payment",
      }),
    ).toEqual({
      type: "event",
      url: "https://example.test/checkout",
    });
  });
});
