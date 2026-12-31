import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/(protected)/dashboard/page";
import ForgotPasswordPage from "@/app/passwort-vergessen/page";
import { LoginForm } from "@/components/auth/login-form";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  loadDashboard: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/components/dashboard/data", () => ({
  loadDashboard: mocks.loadDashboard,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

const email = "test@example.test";
const lesson = {
  position: 1,
  slug: "einstieg",
  title: "Deine erste Lektion",
  duration: 10,
  watchedSeconds: 0,
};
const dashboard = {
  hasAccess: true,
  currentLesson: lesson,
  completedCount: 0,
  progressPercent: 0,
  lessons: [lesson],
};
const welcome = { searchParams: Promise.resolve({ willkommen: "1" }) };
const send = () =>
  screen.getByRole("button", { name: "Link per E-Mail senden" });

beforeEach(() => {
  mocks.requireUser.mockResolvedValue({ email });
  mocks.loadDashboard.mockResolvedValue(dashboard);
  vi.stubGlobal("fetch", mocks.fetch);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("Passwort nach der Zahlung", () => {
  it("lässt den Kurs sofort starten und verwendet nur die Konto-Adresse nach einem Klick", async () => {
    const user = userEvent.setup();
    mocks.fetch.mockResolvedValueOnce(Response.json({ ok: true }));
    render(
      await DashboardPage({
        searchParams: Promise.resolve({
          willkommen: "1",
          email: "other@example.test",
        }),
      }),
    );
    const lessonLink = screen.getByRole("link", { name: "Video starten" });
    expect(lessonLink).toHaveAttribute("href", "/schulung/lektion/einstieg");
    expect(screen.getByText(email)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(mocks.fetch).not.toHaveBeenCalled();

    await user.click(send());
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).toHaveBeenCalledWith(
      "/api/auth/password-reset",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/in diesem Browser/);
    expect(
      screen.queryByRole("button", { name: "Link per E-Mail senden" }),
    ).toBeNull();
    expect(lessonLink).toBeInTheDocument();
  });

  it("zeigt beim normalen Dashboard-Aufruf und in der Admin-Vorschau keinen Versand an", async () => {
    const view = render(
      await DashboardPage({ searchParams: Promise.resolve({}) }),
    );
    expect(screen.queryByText("Passwort für später festlegen")).toBeNull();
    mocks.loadDashboard.mockResolvedValueOnce({
      ...dashboard,
      adminPreview: true,
    });
    view.rerender(await DashboardPage(welcome));
    expect(screen.queryByText("Passwort für später festlegen")).toBeNull();
    expect(mocks.requireUser).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("lässt bei einem Netzwerkfehler einen neuen Versuch zu und erklärt die Versandsperre", async () => {
    const user = userEvent.setup();
    mocks.fetch
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Response.json({ ok: false }, { status: 429 }));
    render(await DashboardPage(welcome));
    await user.click(send());
    expect(screen.getByRole("status")).toHaveTextContent(/Internetverbindung/);
    await user.click(send());
    expect(screen.getByRole("status")).toHaveTextContent(/mehrere Links/);
    expect(
      screen.getByRole("link", { name: "Video starten" }),
    ).toBeInTheDocument();
  });

  it("bietet die erste Einrichtung aus der Bestätigungsmail an, ohne Konten zu verraten", async () => {
    const user = userEvent.setup();
    mocks.fetch.mockResolvedValueOnce(Response.json({ ok: true }));
    render(
      await ForgotPasswordPage({
        searchParams: Promise.resolve({ reason: "setup" }),
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Passwort festlegen" }),
    ).toBeInTheDocument();
    await user.click(send());
    expect(mocks.fetch).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/E-Mail-Adresse/), email);
    await user.click(send());
    expect(mocks.fetch).toHaveBeenCalledWith(
      "/api/auth/password-reset",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Wenn ein Konto/);
  });

  it("lässt Teilnehmer den Link auch im Login finden", () => {
    render(<LoginForm />);
    expect(
      screen.getByRole("link", { name: /Passwort vergessen oder noch keins/ }),
    ).toHaveAttribute("href", "/passwort-vergessen");
  });
});
