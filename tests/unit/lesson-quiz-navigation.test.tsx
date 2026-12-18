import {
  fireEvent,
  cleanup,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonQuiz } from "@/components/course/lesson-quiz";

const lessonId = "30000000-0000-4000-8000-000000000001";

const props = {
  lessonId,
  lessonPosition: 1,
  published: true,
  available: true,
  alreadyPassed: false,
};
const nextLesson = {
  position: 2,
  href: "/schulung/lektion/technik#praxis",
  title: "Die Technik",
};
const attempt = {
  attemptId: "10000000-0000-4000-8000-000000000001",
  questions: Array.from({ length: 5 }, (_, questionIndex) => ({
    id: `50000000-0000-4000-8000-${String(questionIndex + 1).padStart(12, "0")}`,
    text: `Testfrage ${questionIndex + 1}`,
    options: Array.from({ length: 4 }, (_, optionIndex) => ({
      id: `60000000-0000-4000-${String(questionIndex + 1).padStart(4, "0")}-${String(optionIndex + 1).padStart(12, "0")}`,
      text: `Antwort ${optionIndex + 1}`,
    })),
  })),
};

const button = (name: string) => screen.getByRole("button", { name });
const choice = (index: number) =>
  screen.getByRole("radio", { name: `Antwort ${index}` });
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json(attempt, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
});

async function answerAll() {
  fireEvent.click(button("Wissenstest starten"));
  await screen.findByText("Testfrage 1");
  for (let i = 1; i <= 5; i++) {
    expect(screen.getByText(`Testfrage ${i}`)).toHaveFocus();
    const forward = button(i === 5 ? "Antworten prüfen" : "Nächste Frage");
    expect(forward).toBeDisabled();
    fireEvent.click(choice(1));
    fireEvent.click(forward);
  }
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Quiz-Navigation nach bestätigter Praxisaufgabe", () => {
  it("startet erst nach der Freigabe und fokussiert mit einem Klick die erste Frage", async () => {
    const { rerender } = render(<LessonQuiz {...props} available={false} />);
    expect(screen.getByText("Wissenstest noch gesperrt")).toBeVisible();
    window.dispatchEvent(new Event(`quiz-navigate:${lessonId}`));
    expect(fetchMock).not.toHaveBeenCalled();
    rerender(<LessonQuiz {...props} available />);
    fireEvent.click(
      screen.getByRole("button", { name: "Wissenstest starten" }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/quiz/${lessonId}/start`,
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        body: JSON.stringify({ lessonId }),
      }),
    );
    const firstQuestion = await screen.findByText("Testfrage 1");
    await waitFor(() => expect(firstQuestion).toHaveFocus());
  });

  it("springt nach übersprungenen Fragen zur nächsten offenen Antwort", async () => {
    render(<LessonQuiz {...props} />);
    fireEvent.click(button("Wissenstest starten"));
    const first = await screen.findByRole("tab", {
      name: "Frage 1, noch offen",
    });
    first.focus();
    fireEvent.keyDown(first, { key: "End" });
    expect(
      screen.getByRole("tab", { name: "Frage 5, noch offen" }),
    ).toHaveFocus();
    fireEvent.click(choice(1));
    fireEvent.click(button("Weiter zu Frage 1"));
    expect(screen.getByText("Frage 1 von 5")).toBeVisible();
    expect(screen.getByText("1 von 5 beantwortet")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Antworten prüfen" }),
    ).toBeNull();
  });

  it("zeigt alle Antworten vor der Abgabe, erlaubt Korrekturen und sendet nur einmal", async () => {
    const onPassed = vi.fn();
    render(
      <LessonQuiz {...props} nextLesson={nextLesson} onPassed={onPassed} />,
    );
    await answerAll();
    expect(screen.getByText("Deine Antworten im Überblick")).toHaveFocus();
    expect(screen.getAllByText("Antwort 1")).toHaveLength(5);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(button("Antwort auf Frage 3 ändern"));
    expect(screen.getByText("Testfrage 3")).toHaveFocus();
    expect(choice(1)).toBeChecked();
    fireEvent.click(choice(4));
    fireEvent.click(button("Antworten prüfen"));
    expect(screen.getByText("Antwort 4")).toBeVisible();

    fetchMock.mockResolvedValueOnce(
      Response.json({
        passed: true,
        score: 4,
        total: 5,
        nextLessonSlug: "technik",
      }),
    );
    const submit = button("Antworten abgeben");
    fireEvent.click(submit);
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(await screen.findByText("Wissenstest bestanden")).toHaveFocus();
    expect(
      screen.getByRole("link", { name: "Weiter zu Lektion 2" }),
    ).toHaveAttribute("href", "/schulung/lektion/technik");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onPassed).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe(`/api/quiz/${lessonId}/submit`);
    expect(JSON.parse(options.body).answers[2]).toEqual({
      questionId: attempt.questions[2].id,
      optionId: attempt.questions[2].options[3].id,
    });
  });

  it("behält die Auswahl bei einem Fehler und bietet nach einem Fehlversuch Video und Test an", async () => {
    render(<LessonQuiz {...props} />);
    await answerAll();
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ message: "Bitte erneut versuchen." }, { status: 503 }),
      )
      .mockResolvedValueOnce(
        Response.json({ passed: false, score: 3, total: 5 }),
      )
      .mockResolvedValueOnce(Response.json(attempt));
    fireEvent.click(button("Antworten abgeben"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bitte erneut versuchen.",
    );
    expect(screen.getAllByText("Antwort 1")).toHaveLength(5);
    fireEvent.click(button("Antworten abgeben"));
    expect(await screen.findByText("Noch nicht bestanden")).toHaveFocus();
    expect(
      screen.getByRole("link", { name: "Video noch einmal ansehen" }),
    ).toHaveAttribute("href", "#kursvideo");
    fireEvent.click(button("Wissenstest wiederholen"));
    expect(await screen.findByText("Testfrage 1")).toHaveFocus();
    expect(screen.getByText("0 von 5 beantwortet")).toBeVisible();
  });

  it("setzt nach einem bestandenen Test direkt am nächsten Lernschritt oder beim Zertifikat fort", () => {
    const { rerender } = render(
      <LessonQuiz {...props} alreadyPassed nextLesson={nextLesson} />,
    );
    expect(
      screen.getByRole("link", { name: "Weiter zu Lektion 2" }),
    ).toHaveAttribute("href", nextLesson.href);
    rerender(<LessonQuiz {...props} alreadyPassed lessonPosition={7} />);
    expect(
      screen.getByRole("link", { name: "Zum Zertifikatsbereich" }),
    ).toHaveAttribute("href", "/zertifikat");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
