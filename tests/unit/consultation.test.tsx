import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Controls, initialValue } from "@/components/practice/controls";
import { shakeMistake } from "@/components/practice/mistake-motion";
import { getPractice } from "@/data/practice";
import { matchesTask } from "@/lib/practice-answer";

const task = getPractice(6).tasks[3];
vi.mock("@/components/practice/mistake-motion", () => ({
  shakeMistake: vi.fn(),
}));

function Chat() {
  const [value, change] = useState(initialValue(task));
  return (
    <>
      <Controls task={task} value={value} change={change} />
      <button onClick={() => change(initialValue(task))}>Zurücksetzen</button>
      {matchesTask(task, value) && <p>Vollständig</p>}
    </>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.mocked(shakeMistake).mockClear();
});

describe("Erstberatung im Übungschat", () => {
  it("bleibt bei der aktuellen Frage, erklärt unpassende Antworten und kann neu begonnen werden", async () => {
    const user = userEvent.setup();
    render(<Chat />);
    expect(
      screen.getByRole("log", { name: "Übungschat mit Nina" }),
    ).toHaveTextContent("kaum Mascara");
    const wrong = screen.getByRole("button", {
      name: /die Mitte über der Pupille/,
    });
    await user.click(wrong);
    expect(wrong).toHaveAttribute("data-wrong", "true");
    expect(wrong).toHaveAccessibleDescription(/Nicht ganz.*weiter außen/);
    await user.click(wrong);
    expect(shakeMistake).toHaveBeenCalledTimes(2);
    expect(wrong).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("weiter außen");
    expect(screen.getByText("Nachricht 1 von 3")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Zurücksetzen" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /sanfte Betonung außen/ }),
    );
    await user.click(screen.getByRole("button", { name: /einen Fächer/ }));
    expect(screen.getByRole("status")).toHaveTextContent("Volumentechnik");
    expect(screen.getByRole("log")).toHaveTextContent("sanfte Betonung außen");
    expect(screen.getByText("Nachricht 2 von 3")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Letzte Antwort zurücknehmen" }),
    );
    expect(screen.getByText("Nachricht 1 von 3")).toBeVisible();
    expect(screen.getByRole("img", { name: /Ninas Entwurf/ })).toBeVisible();
  });

  it("wertet alle drei Antworten aus, ohne eine Nachricht zu verschicken", async () => {
    const user = userEvent.setup();
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    render(<Chat />);
    for (const name of [
      /sanfte Betonung außen/,
      /jede geeignete Naturwimper/,
      /Beratung in Bonn/,
    ]) {
      expect(screen.queryByText("Vollständig")).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name }));
    }
    expect(screen.getByText("Vollständig")).toBeVisible();
    expect(screen.getByText("Gespräch beendet")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Letzte Antwort zurücknehmen" }),
    );
    expect(screen.queryByText("Vollständig")).not.toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });
});
