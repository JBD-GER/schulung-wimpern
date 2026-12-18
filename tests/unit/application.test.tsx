import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Application } from "@/components/practice/application";

afterEach(cleanup);

function InteractiveModel() {
  const [value, change] = useState<number[]>([]);
  return (
    <>
      <Application value={value} change={change} />
      <p data-testid="answer">{value.join(",")}</p>
      <button onClick={() => change([])}>Neu starten</button>
    </>
  );
}

const button = (name: string) => screen.getByRole("button", { name });

describe("1:1-Applikation am Übungsmodell", () => {
  it("bestätigt erst nach sechs Arbeitsschritten und lässt Fehler korrigieren", async () => {
    const user = userEvent.setup();
    render(<InteractiveModel />);
    const answer = screen.getByTestId("answer");
    expect(button("Schritt zurück")).toBeDisabled();
    await user.click(button("Greifpinzette"));
    expect(screen.getByRole("status")).toHaveTextContent("Trenne zuerst");
    await user.click(button("Isolierpinzette"));
    await user.click(button("Wimper 1, mit Extension"));
    expect(screen.getByRole("status")).toHaveTextContent(
      "schon eine Extension",
    );
    expect(answer).toBeEmptyDOMElement();
    await user.click(button("Wimper 2, frei"));
    expect(answer).toHaveTextContent(/^1$/);
    await user.click(button("Fächer"));
    expect(screen.getByRole("status")).toHaveTextContent("mehreren Fasern");
    await user.click(button("Einzelwimper"));
    await user.click(button("Direkt setzen"));
    expect(answer).toHaveTextContent(/^1,2$/);
    await user.click(button("Kleber aufnehmen"));
    await user.click(button("Auf den Modellrand setzen"));
    expect(screen.getByRole("status")).toHaveTextContent(
      "den Rand nicht berühren",
    );
    expect(answer).toHaveTextContent(/^1,2,3$/);
    expect(screen.queryByText("ca. 1 mm")).not.toBeInTheDocument();
    await user.click(button("Auf die Modellwimper setzen"));
    expect(screen.getByText("ca. 1 mm")).toBeVisible();
    await user.click(button("Mehr Kleber"));
    expect(answer).toHaveTextContent(/^1,2,3,4$/);
    await user.click(button("Pinzetten lösen"));
    expect(screen.getByText("ca. 1 mm")).toBeVisible();
    await user.click(button("Nächste Wimper"));
    expect(answer).toHaveTextContent(/^1,2,3,4,5$/);
    await user.click(button("Trennung prüfen"));
    expect(answer).toHaveTextContent(/^1,2,3,4,5,6$/);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Beide Nachbarn sind frei",
    );
    await user.click(button("Schritt zurück"));
    expect(answer).toHaveTextContent(/^1,2,3,4,5$/);
    expect(button("Trennung prüfen")).toBeEnabled();
  });

  it("markiert Fehlversuche, wiederholt den Hinweis und respektiert reduzierte Bewegung", async () => {
    const user = userEvent.setup();
    render(<InteractiveModel />);
    const wrong = button("Greifpinzette");
    const help = button("Isolierpinzette");
    const animate = vi.fn();
    const media = vi.fn().mockReturnValue({ matches: false });
    Object.defineProperty(wrong, "animate", { value: animate });
    vi.stubGlobal("matchMedia", media);
    try {
      await user.click(wrong);
      expect(wrong).toHaveAttribute("data-result", "wrong");
      expect(help).toHaveAttribute("data-result", "hint");
      expect(wrong).toHaveAccessibleDescription(
        /Noch nicht ganz.*Isolierpinzette/,
      );
      expect(wrong).toHaveFocus();
      await user.click(wrong);
      expect(animate).toHaveBeenCalledTimes(2);
      media.mockReturnValue({ matches: true });
      await user.click(wrong);
      expect(animate).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId("answer")).toBeEmptyDOMElement();
      await user.click(help);
      expect(screen.getByRole("status")).toHaveTextContent(
        "kurze, freie Wimper",
      );
      await user.click(button("Wimper 3, mit Extension"));
      expect(button("Wimper 2, frei")).toHaveAttribute("data-result", "hint");
      await user.click(button("Wimper 2, frei"));
      expect(screen.getByRole("status")).toHaveAttribute("data-error", "false");
      expect(button("Einzelwimper")).not.toHaveAttribute("data-result");
      expect(screen.getByTestId("answer")).toHaveTextContent(/^1$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("unterstützt die Tastatur und verwirft die Werkzeugauswahl bei externem Reset", async () => {
    const user = userEvent.setup();
    render(<InteractiveModel />);
    const sequence = [
      "Isolierpinzette",
      "Neu starten",
      "Isolierpinzette",
      "Wimper 2, frei",
      "Einzelwimper",
      "Kleber aufnehmen",
      "Auf die Modellwimper setzen",
      "Pinzetten lösen",
      "Trennung prüfen",
    ];
    for (const step of sequence) {
      button(step).focus();
      await user.keyboard("{Enter}");
    }
    expect(screen.getByTestId("answer")).toHaveTextContent(/^1,2,3,4,5,6$/);
  });

  it("lässt einen bereits bestätigten Schritt im gesperrten Lernfeld unverändert", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <fieldset disabled>
        <Application value={[1, 2, 3, 4, 5, 6]} change={change} />
      </fieldset>,
    );
    await user.click(button("Schritt zurück"));
    expect(change).not.toHaveBeenCalled();
  });
});
