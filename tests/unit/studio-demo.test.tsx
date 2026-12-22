import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Probelektion } from "@/components/studio/probelektion";
import { StudioDemo } from "@/components/studio/studio-demo";
import { demoCompleted, demoStarted } from "@/lib/client/funnel";

vi.mock("@/lib/client/funnel", () => ({
  demoStarted: vi.fn(),
  demoCompleted: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function button(name: string | RegExp) {
  return screen.getByRole("button", { name });
}

describe("Mias Probelektion", () => {
  it("zeigt bei jedem Fehlversuch einen Tipp und behält den Tastaturfokus", async () => {
    const user = userEvent.setup();
    render(<StudioDemo />);
    const wrong = button("Außen am längsten");
    const tip = button("In der Mitte am längsten");
    expect(tip).not.toHaveAccessibleDescription();
    wrong.focus();
    await user.keyboard("{Enter}");
    expect(wrong).toHaveAttribute("data-wrong", "true");
    expect(wrong).toHaveAccessibleDescription(/Nicht ganz.*Mitte mehr Länge/);
    expect(tip).toHaveAccessibleDescription("Empfohlene Antwort");
    const firstFeedback = screen.getByText("Nicht ganz.");
    await user.keyboard(" ");
    expect(firstFeedback).not.toBeInTheDocument();
    expect(wrong).toHaveFocus();
    expect(wrong).toHaveAccessibleDescription(/Nicht ganz/);
    expect(button("Zu Mias Nachricht")).toBeDisabled();
    await user.tab();
    expect(tip).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(wrong).not.toHaveAttribute("data-wrong");
    expect(wrong).not.toHaveAccessibleDescription();
    expect(tip).toHaveAccessibleDescription(/Genau!/);
    expect(button("Zu Mias Nachricht")).toBeEnabled();
  });

  it("zeigt jeden Entwurf am Auge, gibt Hinweise und lässt sich zurücksetzen", async () => {
    const user = userEvent.setup();
    render(<StudioDemo />);

    const image = screen.getByRole("img", { name: /Naturwimpern/ });
    const natural = image.innerHTML;
    expect(screen.queryByRole("slider")).toBeNull();
    expect(button("Zu Mias Nachricht")).toBeDisabled();

    await user.click(button("Außen am längsten"));
    expect(screen.getByRole("status")).toHaveTextContent("nach außen");
    expect(button("Zu Mias Nachricht")).toBeDisabled();
    expect(image.innerHTML).not.toEqual(natural);

    await user.click(button("In der Mitte am längsten"));
    const center = image.innerHTML;
    expect(button("Zu Mias Nachricht")).toBeEnabled();

    fireEvent.change(screen.getByRole("slider"), { target: { value: "50" } });
    expect(image.innerHTML).not.toEqual(center);
    expect(image.innerHTML).not.toEqual(natural);
    await user.click(button("Natur"));
    expect(image.innerHTML).toEqual(natural);
    await user.click(button("Entwurf"));
    expect(image.innerHTML).toEqual(center);

    await user.click(button("Neu starten"));
    expect(image.innerHTML).toEqual(natural);
    expect(screen.queryByRole("slider")).toBeNull();
    expect(button("Zu Mias Nachricht")).toBeDisabled();
  });

  it("schaltet die drei Situationen in Reihenfolge frei und bietet Buchung und Wiederholung an", async () => {
    const user = userEvent.setup();
    render(<StudioDemo />);
    await user.click(button("In der Mitte am längsten"));
    await user.click(button("Zu Mias Nachricht"));
    expect(screen.getByRole("img")).toHaveAccessibleName(/kleine Lücke/);
    await user.click(button("Tag 1"));
    expect(screen.getByRole("img")).toHaveAccessibleName(/erster Look/);
    await user.click(button(/Du schläfst/));
    expect(screen.getByRole("status")).toHaveTextContent(
      /Nicht ganz.*seit wann/,
    );
    expect(button(/Danke fürs Melden/)).toHaveAccessibleDescription(
      "Empfohlene Antwort",
    );
    expect(button("Zum Auffülltermin")).toBeDisabled();
    await user.click(button(/Danke fürs Melden/));
    await user.click(button("Zum Auffülltermin"));

    await user.click(button(/Längere Spitzen/));
    expect(screen.getByRole("status")).toHaveTextContent(/Nicht ganz.*Kürze/);
    expect(button(/Mittig betont/)).toHaveAccessibleDescription(
      "Empfohlene Antwort",
    );
    expect(button("Beide Looks vergleichen")).toBeDisabled();
    await user.click(button(/Mittig betont/));
    await user.click(button("Beide Looks vergleichen"));
    expect(screen.getByRole("link", { name: "Zum Kurs" })).toHaveAttribute(
      "href",
      "/weiterbildung#buchen",
    );
    // The standalone practice preview has no public tracking callbacks.
    expect(screen.getByRole("link", { name: "Zum Kurs" })).not.toHaveAttribute(
      "data-funnel-offer",
    );
    expect(demoStarted).not.toHaveBeenCalled();
    expect(demoCompleted).not.toHaveBeenCalled();
    expect(screen.getByRole("slider")).toHaveAccessibleName(
      "Tag 1 mit Tag 21 vergleichen",
    );
    await user.click(button("Fall wiederholen"));
    expect(button("Zu Mias Nachricht")).toBeDisabled();
    expect(screen.getByRole("img")).toHaveAccessibleName(/Naturwimpern/);
  });
});

describe("Öffentliche Probelektion", () => {
  it("meldet den ersten Handgriff erst nach der Isolation und den Abschluss erst nach der Kontrolle", () => {
    render(<Probelektion />);
    fireEvent.click(button("Isolierpinzette"));
    fireEvent.click(button("Wimper 1, mit Extension"));
    expect(demoStarted).not.toHaveBeenCalled();
    fireEvent.click(button("Wimper 2, frei"));
    expect(demoStarted).toHaveBeenCalledExactlyOnceWith("lash");
    for (const step of [
      "Einzelwimper",
      "Kleber aufnehmen",
      "Auf die Modellwimper setzen",
      "Pinzetten lösen",
      "Nächste Wimper",
    ])
      fireEvent.click(button(step));
    expect(screen.getByText(/Übungsmodell · 6 \/ 6/)).toBeVisible();
    expect(demoCompleted).not.toHaveBeenCalled();
    const last = button("Trennung prüfen");
    fireEvent.click(button("Mias Styling"));
    fireEvent.click(last);
    expect(demoCompleted).not.toHaveBeenCalled();
    fireEvent.click(button("Wimper setzen"));
    fireEvent.click(button("Trennung prüfen"));
    expect(demoCompleted).toHaveBeenCalledExactlyOnceWith("lash");
    const link = screen.getByRole("link", { name: "Zum Kurs" });
    expect(link).toHaveAttribute("data-funnel-offer", "lash");
    fireEvent.click(button(/^Mias Styling$/));
    expect(link).not.toHaveAttribute("data-funnel-offer");
  });

  it("meldet Mias erste Auswahl auch bei Fehler und den Abschluss erst beim Vergleich", () => {
    render(<Probelektion />);
    fireEvent.click(button("Mias Styling"));
    expect(demoStarted).not.toHaveBeenCalled();
    fireEvent.click(button("Außen am längsten"));
    expect(demoStarted).toHaveBeenCalledExactlyOnceWith("mia");
    for (const step of [
      "In der Mitte am längsten",
      "Zu Mias Nachricht",
      /Danke fürs Melden/,
      "Zum Auffülltermin",
      /Mittig betont/,
    ])
      fireEvent.click(button(step));
    expect(demoStarted).toHaveBeenCalledTimes(1);
    expect(demoCompleted).not.toHaveBeenCalled();
    fireEvent.click(button("Beide Looks vergleichen"));
    expect(screen.getByText("Mias neuer Look steht!")).toBeVisible();
    expect(demoCompleted).toHaveBeenCalledExactlyOnceWith("mia");
    const link = screen.getByRole("link", { name: "Zum Kurs" });
    expect(link).toHaveAttribute("data-funnel-offer", "mia");
    fireEvent.click(button("Wimper setzen"));
    expect(link).not.toHaveAttribute("data-funnel-offer");
    fireEvent.click(button("Mias Styling"));
    expect(demoCompleted).toHaveBeenCalledTimes(1);
  });
});
