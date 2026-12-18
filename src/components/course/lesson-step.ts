import type { LessonSummary } from "@/components/dashboard/data";

export function lessonStep(lesson: LessonSummary) {
  const path = `/schulung/lektion/${lesson.slug}`;
  if (lesson.status === "completed")
    return { href: path, label: "Wiederholen" };
  if (!lesson.videoCompleted) {
    return {
      href: path,
      label: lesson.watchedSeconds > 0 ? "Video fortsetzen" : "Video starten",
    };
  }
  return lesson.practiceCompleted
    ? { href: path + "#wissenstest", label: "Zum Wissenstest" }
    : { href: path + "#praxis", label: "Zur Praxisaufgabe" };
}
