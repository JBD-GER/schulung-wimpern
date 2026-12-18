import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LessonFlow } from "@/components/course/lesson-flow";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/components/course/secure-video-player", () => ({
  SecureVideoPlayer: ({
    onVideoCompleted,
  }: {
    onVideoCompleted: () => void;
  }) => (
    <button type="button" onClick={onVideoCompleted}>
      Videonachweis bestätigen
    </button>
  ),
}));
vi.mock("@/components/course/lesson-quiz", () => ({
  LessonQuiz: ({ available }: { available: boolean }) => (
    <button type="button" disabled={!available}>
      Test starten
    </button>
  ),
}));

const lesson = {
  lessonId: "lesson2",
  lessonPosition: 2,
  taskCount: 4,
  lessonTitle: "1:1-Technik",
  watchedPercent: 0,
  watchedSeconds: 0,
  videoAvailable: true,
  videoCompleted: false,
  practiceCompleted: false,
  legacyCompleted: false,
  quizPassed: false,
  quizPublished: true,
  quizAvailable: false,
  adminPreview: false,
  courseCompleted: false,
  notes: null,
};
afterEach(() => {
  cleanup();
  refresh.mockReset();
});

describe("Lektionsschritte", () => {
  it("holt die Praxis nach dem Videonachweis neu und öffnet anschließend den bestätigten Test", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LessonFlow {...lesson}>{null}</LessonFlow>);
    expect(screen.getByText("Praxisaufgabe noch gesperrt")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Videonachweis bestätigen" }),
    );
    expect(refresh).toHaveBeenCalledOnce();
    rerender(
      <LessonFlow {...lesson} videoCompleted>
        <p>Aufgabe 1</p>
      </LessonFlow>,
    );
    expect(screen.getByText("Aufgabe 1")).toBeVisible();
    expect(screen.getByRole("button", { name: "Test starten" })).toBeDisabled();
    rerender(
      <LessonFlow {...lesson} videoCompleted practiceCompleted quizAvailable>
        <p>Aufgaben gelöst</p>
      </LessonFlow>,
    );
    expect(screen.getByRole("button", { name: "Test starten" })).toBeEnabled();
  });
  it("startet bei fehlender Videodatei keinen Player und lässt bestätigte Praxis zugänglich", () => {
    render(
      <LessonFlow {...lesson} videoAvailable={false} videoCompleted>
        <p>Aufgabe 1</p>
      </LessonFlow>,
    );
    expect(screen.queryByText("Videonachweis bestätigen")).toBeNull();
    expect(screen.getByText("Aufgabe 1")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Zur Praxisaufgabe" }),
    ).toHaveAttribute("href", "#praxis");
  });
});
