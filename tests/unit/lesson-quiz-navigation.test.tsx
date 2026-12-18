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

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        attemptId: "10000000-0000-4000-8000-000000000001",
        questions: Array.from({ length: 5 }, (_, questionIndex) => ({
          id: `50000000-0000-4000-8000-${String(questionIndex + 1).padStart(12, "0")}`,
          text: `Testfrage ${questionIndex + 1}`,
          options: Array.from({ length: 4 }, (_, optionIndex) => ({
            id: `60000000-0000-4000-${String(questionIndex + 1).padStart(4, "0")}-${String(optionIndex + 1).padStart(12, "0")}`,
            text: `Antwort ${optionIndex + 1}`,
          })),
        })),
      }),
      { status: 201, headers: { "content-type": "application/json" } },
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Quiz-Navigation nach bestätigter Praxisaufgabe", () => {
  it("startet erst nach der Freigabe und fokussiert mit einem Klick die erste Frage", async () => {
    const props = {
      lessonId,
      lessonPosition: 1,
      published: true,
      alreadyPassed: false,
    };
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
});
