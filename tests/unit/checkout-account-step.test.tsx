import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/client/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/client/funnel", () => ({
  cancelFunnelNavigation: vi.fn(),
  checkoutOpened: vi.fn(),
  funnelStep: vi.fn(),
}));

import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import {
  cancelFunnelNavigation,
  checkoutOpened,
  funnelStep,
} from "@/lib/client/funnel";

const fetchMock = vi.fn();
const identity = {
  firstName: "Erika",
  lastName: "Mustermann",
  email: "erika@example.test",
};

function renderCheckout(available = true) {
  return render(
    <CheckoutFlow
      product={{
        name: "Online-Schulung Wimpernverlängerung",
        unitAmount: 14900,
        currency: "EUR",
        taxBehavior: "inclusive",
        available,
      }}
      publishableKey="pk_test_checkout"
      consentVersion="checkout-2026-07-22"
    />,
  );
}

describe("Teilnehmerkonto im Checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock
      .mockReset()
      .mockImplementation(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/checkout/intent/status") {
            return Response.json(
              { error: "checkout_intent_required" },
              { status: 401 },
            );
          }
          if (url === "/api/auth/session") {
            return Response.json({
              authenticated: false,
              emailVerified: false,
            });
          }
          if (url === "/api/checkout/intent" && init?.method === "POST") {
            return Response.json(
              { ok: true, ready: true, accountMode: "new" },
              { status: 201 },
            );
          }
          if (
            url === "/api/checkout/intent/cancel" &&
            init?.method === "POST"
          ) {
            return Response.json({ ok: true, redirectUrl: "/checkout" });
          }
          throw new Error(`Unexpected checkout request: ${url}`);
        },
      );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("verwirft den Buchungsklick bei nicht freigegebenem Checkout", () => {
    renderCheckout(false);
    expect(cancelFunnelNavigation).toHaveBeenCalledOnce();
    expect(checkoutOpened).not.toHaveBeenCalled();
    expect(funnelStep).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("misst bei wiederhergestellten Teilnehmerdaten weder Einstieg noch Bestätigung", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ ready: true, phase: "billing", identity }),
    );
    renderCheckout();
    await screen.findByRole("heading", { name: "Rechnungsdaten" });
    expect(cancelFunnelNavigation).toHaveBeenCalledOnce();
    expect(checkoutOpened).not.toHaveBeenCalled();
    expect(funnelStep).not.toHaveBeenCalled();
  });

  it("verwirft bei einem Fehler der Sitzungsprüfung nur die Messung", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network interrupted"));
    renderCheckout();
    expect(await screen.findByLabelText(/^Vorname/)).toBeEnabled();
    expect(cancelFunnelNavigation).toHaveBeenCalledOnce();
    expect(checkoutOpened).not.toHaveBeenCalled();
    expect(funnelStep).not.toHaveBeenCalled();
  });

  it("verwirft den Buchungsklick bei nicht verfügbarem Anmeldestatus", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ ready: false }))
      .mockResolvedValueOnce(
        Response.json({ message: "Profilfehler" }, { status: 503 }),
      );
    renderCheckout();
    expect(await screen.findByLabelText(/^Vorname/)).toBeEnabled();
    expect(cancelFunnelNavigation).toHaveBeenCalledOnce();
    expect(checkoutOpened).not.toHaveBeenCalled();
  });

  it("misst keinen Schrittwechsel, wenn die Teilnehmerin vor dem Serverergebnis gegangen ist", async () => {
    const user = userEvent.setup();
    let accept!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      accept = resolve;
    });
    fetchMock
      .mockResolvedValueOnce(Response.json({ ready: false }))
      .mockResolvedValueOnce(
        Response.json({
          authenticated: true,
          emailVerified: true,
          user: identity,
        }),
      )
      .mockReturnValueOnce(pending);
    const page = renderCheckout();
    await user.click(
      await screen.findByRole("button", {
        name: "Mit diesem Konto fortfahren",
      }),
    );
    page.unmount();
    await act(async () => {
      accept(Response.json({ ok: true, ready: true }, { status: 201 }));
      await pending;
    });
    expect(funnelStep).not.toHaveBeenCalled();
  });

  it("misst eine bestehende Nutzerin erst bei akzeptierter Buchung nach Login", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.click(await screen.findByRole("button", { name: "Anmelden" }));
    const login = screen.getByRole("button", { name: /Sicher anmelden/ });
    await user.click(login);
    expect(funnelStep).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/^E-Mail-Adresse/), identity.email);
    await user.type(screen.getByLabelText(/^Passwort/), "SicheresPasswort9!");
    function allowLogin() {
      fetchMock
        .mockResolvedValueOnce(Response.json({ ok: true }))
        .mockResolvedValueOnce(
          Response.json({
            authenticated: true,
            emailVerified: true,
            user: identity,
          }),
        );
    }
    allowLogin();
    fetchMock.mockResolvedValueOnce(
      Response.json({ message: "Buchung abgelehnt" }, { status: 409 }),
    );
    await user.click(login);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Buchung abgelehnt",
    );
    expect(funnelStep).not.toHaveBeenCalled();
    allowLogin();
    await user.click(login);
    await screen.findByRole("heading", { name: "Rechnungsdaten" });
    expect(funnelStep).toHaveBeenCalledExactlyOnceWith("swv_identity_complete");
  });

  it("fragt bei Neukunden nur nach Name und E-Mail und wechselt direkt zur Rechnung", async () => {
    const user = userEvent.setup();
    renderCheckout();

    expect(checkoutOpened).not.toHaveBeenCalled();
    await screen.findByLabelText(/^Vorname/);
    expect(checkoutOpened).toHaveBeenCalledOnce();
    expect(funnelStep).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/^Vorname/), "Erika");
    await user.type(screen.getByLabelText(/^Nachname/), "Mustermann");
    await user.type(
      screen.getByLabelText(/^E-Mail-Adresse/),
      "erika@example.de",
    );
    await user.click(
      screen.getByRole("button", { name: /Weiter zur Adresse/ }),
    );

    await screen.findByRole("heading", { name: "Rechnungsdaten" });
    expect(funnelStep).toHaveBeenCalledExactlyOnceWith("swv_identity_complete");
    expect(
      screen.queryByRole("heading", {
        name: "Bestätige deine E-Mail-Adresse",
      }),
    ).not.toBeInTheDocument();
    const intentCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        url === "/api/checkout/intent" && init?.method === "POST",
    );
    expect(intentCall).toBeDefined();
    const body = JSON.parse(String(intentCall?.[1]?.body));
    expect(body).toEqual({
      firstName: "Erika",
      lastName: "Mustermann",
      email: "erika@example.de",
    });
    expect(body).not.toHaveProperty("passwordConfirmation");
    await waitFor(() =>
      expect(screen.getByLabelText(/^Straße und Hausnummer/)).toBeVisible(),
    );
  });

  it("zeigt eine bestehende Anmeldung vor dem Formular und erlaubt eine gezielte Abmeldung", async () => {
    fetchMock.mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/checkout/intent/status") {
          return Response.json(
            { error: "checkout_intent_required" },
            { status: 401 },
          );
        }
        if (url === "/api/auth/session") {
          return Response.json({
            authenticated: true,
            emailVerified: true,
            user: {
              firstName: "Admin",
              lastName: "Konto",
              email: "admin@example.de",
            },
          });
        }
        if (url === "/api/auth/logout" && init?.method === "POST") {
          return Response.json({ ok: true });
        }
        throw new Error(`Unexpected checkout request: ${url}`);
      },
    );
    const user = userEvent.setup();

    renderCheckout();

    expect(await screen.findByText("Du bist bereits angemeldet")).toBeVisible();
    expect(checkoutOpened).toHaveBeenCalledOnce();
    expect(funnelStep).not.toHaveBeenCalled();
    expect(screen.getByText("admin@example.de")).toBeVisible();
    expect(
      screen.queryByLabelText(/^Passwort festlegen/),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Abmelden und neu buchen" }),
    );

    expect(await screen.findByLabelText(/^Vorname/)).toBeVisible();
    expect(screen.queryByLabelText(/^Passwort/)).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
    });
    expect(funnelStep).not.toHaveBeenCalled();
  });

  it("führt mit der E-Mail des angemeldeten Kontos sicher fort", async () => {
    fetchMock.mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/checkout/intent/status") {
          return Response.json(
            { error: "checkout_intent_required" },
            { status: 401 },
          );
        }
        if (url === "/api/auth/session") {
          return Response.json({
            authenticated: true,
            emailVerified: true,
            user: {
              firstName: "Christoph",
              lastName: "Pfad",
              email: "christoph@example.de",
            },
          });
        }
        if (url === "/api/checkout/intent" && init?.method === "POST") {
          return Response.json(
            { ok: true, ready: true, accountMode: "existing" },
            { status: 201 },
          );
        }
        throw new Error(`Unexpected checkout request: ${url}`);
      },
    );
    const user = userEvent.setup();

    renderCheckout();

    await user.click(
      await screen.findByRole("button", {
        name: "Mit diesem Konto fortfahren",
      }),
    );

    await screen.findByRole("heading", { name: "Rechnungsdaten" });
    expect(funnelStep).toHaveBeenCalledExactlyOnceWith("swv_identity_complete");
    const intentCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        url === "/api/checkout/intent" && init?.method === "POST",
    );
    const body = JSON.parse(String(intentCall?.[1]?.body));
    expect(body).toEqual({
      firstName: "Christoph",
      lastName: "Pfad",
      email: "christoph@example.de",
    });
  });

  it("behält die E-Mail beim Wechsel zur Anmeldung bei einem bestehenden Konto", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.type(
      await screen.findByLabelText(/^Vorname/),
      identity.firstName,
    );
    await user.type(screen.getByLabelText(/^Nachname/), identity.lastName);
    await user.type(screen.getByLabelText(/^E-Mail-Adresse/), identity.email);
    fetchMock.mockResolvedValueOnce(
      Response.json(
        {
          error: "checkout_login_required",
          message: "Bitte melde dich an.",
        },
        { status: 409 },
      ),
    );
    await user.click(
      screen.getByRole("button", { name: /Weiter zur Adresse/ }),
    );
    expect(await screen.findByLabelText(/^Passwort/)).toBeVisible();
    expect(screen.getByLabelText(/^E-Mail-Adresse/)).toHaveValue(
      identity.email,
    );
    expect(funnelStep).not.toHaveBeenCalled();
  });

  it("erlaubt einen anderen Rechnungsnamen und erklärt eine ungültige Postleitzahl", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(Response.json({ ready: true, identity }));
    renderCheckout();
    await user.click(
      await screen.findByRole("button", { name: "Rechnungsnamen ändern" }),
    );
    const name = screen.getByLabelText(/^Vorname/);
    expect(name).toBeVisible();
    expect(name).toHaveValue(identity.firstName);
    await user.clear(name);
    await user.type(name, "Laura");
    await user.type(screen.getByLabelText(/^Straße/), "Testweg 4");
    await user.type(screen.getByLabelText(/^Postleitzahl/), "1234");
    await user.type(screen.getByLabelText(/^Ort/), "Berlin");
    await user.click(
      screen.getByRole("button", { name: /Zur sicheren Zahlung/ }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "fünfstellige Postleitzahl",
    );
    expect(name).toHaveValue("Laura");
    expect(funnelStep).not.toHaveBeenCalled();
  });

  it("behält beim Korrigieren einer Buchung die Adresse nur für dieselbe E-Mail", async () => {
    const user = userEvent.setup();
    renderCheckout();

    await user.type(await screen.findByLabelText(/^Vorname/), "Erika");
    await user.type(screen.getByLabelText(/^Nachname/), "Mustermann");
    await user.type(
      screen.getByLabelText(/^E-Mail-Adresse/),
      "erika@example.de",
    );
    await user.click(
      screen.getByRole("button", { name: /Weiter zur Adresse/ }),
    );

    await user.type(await screen.findByLabelText(/^Straße/), "Testweg 4");
    await user.click(
      await screen.findByRole("button", {
        name: "Zurück zu Teilnehmerdaten",
      }),
    );

    expect(await screen.findByLabelText(/^Vorname/)).toHaveValue("Erika");
    expect(screen.getByLabelText(/^E-Mail-Adresse/)).toHaveValue(
      "erika@example.de",
    );
    expect(fetchMock).toHaveBeenCalledWith("/api/checkout/intent/cancel", {
      method: "POST",
    });
    await user.clear(screen.getByLabelText(/^Vorname/));
    await user.type(screen.getByLabelText(/^Vorname/), "Erika Maria");
    await user.click(
      screen.getByRole("button", { name: /Weiter zur Adresse/ }),
    );
    expect(await screen.findByLabelText(/^Straße/)).toHaveValue("Testweg 4");
    expect(screen.getByText("Erika Maria Mustermann")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Zurück zu Teilnehmerdaten" }),
    );
    const email = await screen.findByLabelText(/^E-Mail-Adresse/);
    await user.clear(email);
    await user.type(email, "andere@example.test");
    await user.click(
      screen.getByRole("button", { name: /Weiter zur Adresse/ }),
    );
    expect(await screen.findByLabelText(/^Straße/)).toHaveValue("");
  });
});
