import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PracticePlayer } from "@/components/practice/practice-player";
import { shakeMistake } from "@/components/practice/mistake-motion";
import type { Practice } from "@/data/practice";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/components/practice/mistake-motion", () => ({
  shakeMistake: vi.fn(),
}));

const practice: Practice = {
  title: "Zwei Übungsschritte",
  tasks: [
    {
      kind: "choice",
      title: "Werkzeug bestimmen",
      prompt: "Womit trennst du die Wimpern?",
      hint: "Denke an das Isolieren.",
      lesson: "Das Werkzeug trennt die Nachbarwimpern.",
      options: ["Bürste", "Isolierpinzette"],
      solution: [1],
    },
    {
      kind: "select",
      title: "Material auswählen",
      prompt: "Welche Karten zeigen Pinzetten?",
      hint: "Wähle die beiden Pinzetten.",
      lesson: "Du hast das Paar gefunden.",
      options: ["Greifpinzette", "Bürste", "Isolierpinzette"],
      solution: [0, 2],
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  refresh.mockClear();
  vi.mocked(shakeMistake).mockClear();
});

const button = (name: string) => screen.getByRole("button", { name });

async function completeTasks(user: ReturnType<typeof userEvent.setup>) {
  for (const name of [
    "Isolierpinzette",
    "Antwort prüfen",
    "Nächste Aufgabe",
    "Isolierpinzette",
    "Greifpinzette",
    "Antwort prüfen",
  ]) {
    await user.click(button(name));
  }
}

describe("Praxisfortschritt", () => {
  it("markiert nur die unpassende Karte und lässt den Tipp beim Korrigieren stehen", async () => {
    const user = userEvent.setup();
    render(<PracticePlayer practice={practice} previewIndex={1} />);
    const right = button("Greifpinzette");
    const wrong = button("Bürste");
    const check = button("Antwort prüfen");
    const status = screen.getByRole("status", { name: "Rückmeldung" });
    await user.click(right);
    await user.click(wrong);
    expect(wrong).not.toHaveAttribute("data-wrong");
    await user.click(check);
    expect(wrong).toHaveAttribute("data-wrong", "true");
    expect(wrong).toHaveAccessibleDescription(
      /Nicht ganz.*Wähle die beiden Pinzetten/,
    );
    expect(right).not.toHaveAttribute("data-wrong");
    expect(status).toHaveTextContent(/Nicht ganz.*Wähle die beiden Pinzetten/);
    await user.click(check);
    expect(shakeMistake).toHaveBeenCalledTimes(2);
    expect(check).toHaveFocus();
    await user.click(wrong);
    expect(right).toHaveAttribute("aria-pressed", "true");
    expect(wrong).not.toHaveAttribute("data-wrong");
    expect(status).toHaveTextContent(practice.tasks[1].hint);
    await user.click(button("Isolierpinzette"));
    await user.click(check);
    expect(status).toHaveTextContent(practice.tasks[1].lesson);
    expect(shakeMistake).toHaveBeenCalledTimes(2);
  });

  it("behält alle Antworten bei Verbindungsfehlern und speichert erst nach Serverbestätigung", async () => {
    const user = userEvent.setup();
    const save = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Offline"))
      .mockResolvedValueOnce(
        Response.json({ message: "Bitte erneut versuchen." }, { status: 503 }),
      )
      .mockResolvedValueOnce(Response.json({ completed: true }));
    vi.stubGlobal("fetch", save);
    render(<PracticePlayer practice={practice} lessonId="lektion-1" />);
    await completeTasks(user);
    expect(save).not.toHaveBeenCalled();
    await user.click(button("Praxis abschließen"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Deine Antworten sind noch hier",
    );
    await user.click(button("Erneut speichern"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bitte erneut versuchen.",
    );
    expect(screen.queryByText("Praxis abgeschlossen")).not.toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
    await user.click(button("Erneut speichern"));
    expect(
      await screen.findByRole("heading", { name: "Praxis abgeschlossen" }),
    ).toBeVisible();
    expect(save).toHaveBeenCalledTimes(3);
    for (const [url, request] of save.mock.calls) {
      expect(url).toEqual("/api/practice/lektion-1");
      expect(request.method).toBe("POST");
      expect(JSON.parse(request.body)).toEqual({ answers: [[1], [2, 0]] });
    }
    expect(refresh).toHaveBeenCalledTimes(1);

    await user.click(button("Noch einmal üben"));
    await completeTasks(user);
    await user.click(button("Übung abschließen"));
    expect(
      screen.getByRole("link", { name: "Zum Wissenstest" }),
    ).toHaveAttribute("href", "#wissenstest");
    expect(save).toHaveBeenCalledTimes(3);
  });

  it("zeigt bei unbestätigter Antwort keinen Abschluss und erlaubt das Zurücksetzen", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ completed: false })),
    );
    render(<PracticePlayer practice={practice} lessonId="lektion-1" />);
    await completeTasks(user);
    await user.click(button("Praxis abschließen"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Speichern ist fehlgeschlagen",
    );
    await user.click(button("Aufgabe zurücksetzen"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(button("Antwort prüfen")).toBeDisabled();
    expect(
      screen.getByRole("heading", { name: "Material auswählen" }),
    ).toBeVisible();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("setzt nur geprüfte Schritte fort und leitet erst nach dem Speichern weiter", async () => {
    const user = userEvent.setup();
    const onCompleted = vi.fn();
    const save = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ completed: false }))
      .mockResolvedValueOnce(Response.json({ completed: true }));
    vi.stubGlobal("fetch", save);
    const props = {
      practice,
      lessonId: "lektion-1",
      draftKey: "praxis-1",
      onCompleted,
    };
    const first = render(<PracticePlayer {...props} />);
    expect(button("Antwort prüfen")).toBeDisabled();
    expect(screen.getByText("Wähle eine Antwort.")).toBeVisible();
    await user.click(button("Isolierpinzette"));
    await user.click(button("Antwort prüfen"));
    expect(sessionStorage.getItem(props.draftKey)).toBeNull();
    await user.click(button("Nächste Aufgabe"));
    await user.click(button("Greifpinzette"));
    expect(screen.getByText("Wähle noch eine Karte.")).toBeVisible();
    expect(sessionStorage.getItem(props.draftKey)).toBe("[[1]]");
    first.unmount();

    render(<PracticePlayer {...props} />);
    await screen.findByRole("heading", { name: "Material auswählen" });
    expect(button("Greifpinzette")).toHaveAttribute("aria-pressed", "false");
    await user.click(button("Greifpinzette"));
    await user.click(button("Isolierpinzette"));
    await user.click(button("Antwort prüfen"));
    await user.click(button("Praxis abschließen"));
    await screen.findByRole("alert");
    expect(sessionStorage.getItem(props.draftKey)).toBe("[[1]]");
    expect(onCompleted).not.toHaveBeenCalled();
    await user.click(button("Erneut speichern"));
    await screen.findByText("Praxis abgeschlossen");
    expect(save.mock.calls[1][1].body).toBe(
      JSON.stringify({ answers: [[1], [0, 2]] }),
    );
    expect(onCompleted).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(props.draftKey)).toBeNull();
  });

  it.each(["[[0]]", "[[1],[0,2]]", "{"])(
    "ignoriert ungültige oder vollständige Entwürfe (%s)",
    async (draft) => {
      sessionStorage.setItem("praxis-1", draft);
      const onCompleted = vi.fn();
      render(
        <PracticePlayer
          practice={practice}
          lessonId="lektion-1"
          draftKey="praxis-1"
          onCompleted={onCompleted}
        />,
      );
      await new Promise(requestAnimationFrame);
      expect(
        screen.getByRole("heading", { name: "Werkzeug bestimmen" }),
      ).toBeVisible();
      expect(onCompleted).not.toHaveBeenCalled();
    },
  );

  it("funktioniert auch dann, wenn der Browser den Tab-Speicher sperrt", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("sessionStorage", undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ completed: true })),
    );
    render(
      <PracticePlayer
        practice={practice}
        lessonId="lektion-1"
        draftKey="praxis-1"
        quizAvailable={false}
      />,
    );
    await completeTasks(user);
    await user.click(button("Praxis abschließen"));
    await screen.findByText("Praxis abgeschlossen");
    expect(screen.queryByRole("link", { name: "Zum Wissenstest" })).toBeNull();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("übt in der Leseansicht ohne Speicherung oder Quizfreigabe", async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    vi.stubGlobal("fetch", save);
    render(
      <PracticePlayer practice={practice} lessonId="lektion-1" readOnly />,
    );
    await completeTasks(user);
    await user.click(button("Übung abschließen"));
    expect(screen.getByText("Praxis abgeschlossen")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Zum Wissenstest" }),
    ).not.toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });
});
