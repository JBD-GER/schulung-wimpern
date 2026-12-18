import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LessonFlow } from "@/components/course/lesson-flow";
import type { Practice } from "@/data/practice";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/components/course/secure-video-player", () => ({
  SecureVideoPlayer: ({
    onVideoCompleted,
    children,
  }: {
    onVideoCompleted: () => void;
    children: ReactNode;
  }) => (
    <div id="kursvideo">
      <button type="button" onClick={onVideoCompleted}>
        Videonachweis bestätigen
      </button>
      {children}
    </div>
  ),
}));

const practice: Practice = {
  title: "Lenas Termin",
  tasks: [
    {
      kind: "choice",
      title: "Das Vorgespräch",
      prompt: "Was kommt zuerst?",
      options: ["Beraten", "Kleben"],
      solution: [0],
      hint: "Sprich zuerst mit Lena.",
      lesson: "Du kennst Lenas Wünsche.",
    },
  ],
};
const lesson = {
  lessonId: "lesson2",
  lessonPosition: 2,
  taskCount: 1,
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
  practice: null,
};
const button = (name: string) => screen.getByRole("button", { name });
afterEach(() => {
  cleanup();
  refresh.mockReset();
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

describe("Lektionsschritte", () => {
  it("lässt das Video zu Ende laufen und führt nach bestätigter Praxis zur Testeinführung", async () => {
    const user = userEvent.setup();
    const save = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ completed: true }));
    vi.stubGlobal("fetch", save);
    const { rerender } = render(<LessonFlow {...lesson} />);
    expect(screen.queryByRole("link", { name: /Praxis/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Wissenstest/ })).toBeNull();
    await user.click(button("Videonachweis bestätigen"));
    expect(refresh).toHaveBeenCalledOnce();
    rerender(<LessonFlow {...lesson} videoCompleted practice={practice} />);
    expect(button("Videonachweis bestätigen")).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Das Vorgespräch" }),
    ).toBeNull();
    await user.click(screen.getByRole("link", { name: "Zur Praxis" }));
    expect(
      await screen.findByRole("heading", { name: "Das Vorgespräch" }),
    ).toBeVisible();
    expect(screen.queryByText("Videonachweis bestätigen")).toBeNull();
    await user.click(button("Beraten"));
    await user.click(button("Antwort prüfen"));
    expect(
      screen.queryByRole("button", { name: "Wissenstest starten" }),
    ).toBeNull();
    await user.click(button("Praxis abschließen"));
    expect(
      await screen.findByRole("button", { name: "Wissenstest starten" }),
    ).toBeEnabled();
    expect(save).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(window.location.hash).toBe("#wissenstest");
    expect(screen.getByRole("link", { name: /Wissenstest/ })).toHaveAttribute(
      "aria-current",
      "step",
    );
  });

  it("öffnet bei fehlendem Video die freigegebene Praxis und bewahrt die Auswahl beim Nachschauen", async () => {
    const user = userEvent.setup();
    render(
      <LessonFlow
        {...lesson}
        videoAvailable={false}
        videoCompleted
        practice={practice}
      />,
    );
    expect(button("Beraten")).toBeVisible();
    await user.click(button("Beraten"));
    await user.click(screen.getByRole("link", { name: /1\. Video/ }));
    expect(await screen.findByText("Video in Vorbereitung")).toBeVisible();
    expect(screen.queryByText("Videonachweis bestätigen")).toBeNull();
    await user.click(screen.getByRole("link", { name: "Zur Praxis" }));
    expect(
      await screen.findByRole("button", { name: "Beraten" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("öffnet den nächsten Schritt auch ohne Sprungmarke und lädt dafür kein Video", () => {
    render(
      <LessonFlow
        {...lesson}
        videoCompleted
        practice={practice}
        practiceCompleted
        quizAvailable
      />,
    );
    expect(button("Wissenstest starten")).toBeVisible();
    expect(screen.queryByText("Videonachweis bestätigen")).toBeNull();
  });

  it("überspringt per Direktlink keinen gesperrten Schritt", async () => {
    window.history.replaceState(null, "", "#wissenstest");
    render(<LessonFlow {...lesson} videoCompleted practice={practice} />);
    await waitFor(() => expect(window.location.hash).toBe("#praxis"));
    expect(button("Beraten")).toBeVisible();
    expect(screen.queryByRole("link", { name: /Wissenstest/ })).toBeNull();
  });

  it("zeigt in der Admin-Vorschau nur Video und Praxis", () => {
    render(<LessonFlow {...lesson} practice={practice} adminPreview />);
    expect(screen.getByRole("link", { name: "Zur Praxis" })).toBeVisible();
    expect(screen.queryByText(/Wissenstest/)).toBeNull();
  });

  it("erhält bei übernommenen Abschlüssen die freiwillige Praxis und gibt den Test erst nach dem Video frei", async () => {
    const user = userEvent.setup();
    render(<LessonFlow {...lesson} practice={practice} legacyCompleted />);
    expect(screen.getByRole("link", { name: "Zur Praxis" })).toBeVisible();
    expect(screen.queryByRole("link", { name: /Wissenstest/ })).toBeNull();
    await user.click(button("Videonachweis bestätigen"));
    expect(screen.getByRole("link", { name: "Zum Wissenstest" })).toBeVisible();
  });
});
