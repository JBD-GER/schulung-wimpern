// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { LESSONS } from "@/data/course";
import { lessonStep } from "@/components/course/lesson-step";
import { mergeLessons } from "@/components/dashboard/data";
import {
  practiceSatisfied,
  progressForCourseVersion,
} from "@/lib/learning-progress";

vi.mock("server-only", () => ({}));

const base = {
  course_version: "2026.1",
  watched_seconds: 140,
  video_completed: false,
  quiz_passed: false,
  legacy_completed: false,
  practice_completed_at: null as string | null,
};

function step(progress: typeof base) {
  const [lesson] = mergeLessons(
    [
      {
        ...LESSONS[0],
        id: "lesson",
        learningStatus: progress.quiz_passed ? "completed" : "in_progress",
        progress,
      },
    ],
    true,
  );
  return lessonStep(lesson);
}

describe("Nächster Lernschritt", () => {
  it("verlinkt jeweils den nächsten erreichbaren Teil", () => {
    const video = { ...base, video_completed: true };
    const practice = {
      ...video,
      practice_completed_at: "2026-12-18T10:00:00Z",
    };
    expect(step(base).label).toBe("Video fortsetzen");
    expect(step(video).href).toMatch(/#praxis$/);
    expect(step(practice).href).toMatch(/#wissenstest$/);
    expect(step({ ...practice, quiz_passed: true }).label).toBe("Wiederholen");
  });

  it("lässt ältere Abschlüsse bestehen, ohne Übungsnachweise zu erfinden", () => {
    expect(practiceSatisfied(null)).toBe(false);
    expect(practiceSatisfied(base)).toBe(false);
    expect(practiceSatisfied({ ...base, quiz_passed: true })).toBe(true);
    const old = progressForCourseVersion(
      {
        ...base,
        practice_completed_at: "2026-12-18T10:00:00Z",
        legacy_completed: true,
      },
      "2027.1",
    );
    expect(practiceSatisfied(old)).toBe(true);
    expect(old?.practice_completed_at).toBeNull();
  });
});
