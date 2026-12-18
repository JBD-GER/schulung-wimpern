import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { StudioDemo } from "@/components/studio/studio-demo";

afterEach(cleanup);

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
    expect(screen.getByRole("slider")).toHaveAccessibleName(
      "Tag 1 mit Tag 21 vergleichen",
    );
    await user.click(button("Fall wiederholen"));
    expect(button("Zu Mias Nachricht")).toBeDisabled();
    expect(screen.getByRole("img")).toHaveAccessibleName(/Naturwimpern/);
  });
});
