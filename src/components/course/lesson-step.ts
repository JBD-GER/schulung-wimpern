import type { LessonSummary } from "@/components/dashboard/data";

export function lessonStep(lesson: LessonSummary) {
  const path = `/schulung/lektion/${lesson.slug}`;
  if (lesson.status === "completed") {
    return {
      href: path,
      label: "Wiederholen",
      number: null,
      title: "Abgeschlossen",
      description: "Du kannst Video und Aufgaben jederzeit wiederholen.",
    };
  }
  if (!lesson.videoCompleted) {
    const started = lesson.watchedSeconds > 0;
    const minutes = Math.floor(lesson.watchedSeconds / 60);
    const seconds = String(Math.floor(lesson.watchedSeconds % 60)).padStart(
      2,
      "0",
    );
    return {
      href: path,
      label: started ? "Video fortsetzen" : "Video starten",
      number: 1,
      title: "Video",
      description: started
        ? `Du machst bei ${minutes}:${seconds} von ${lesson.duration} Min. weiter.`
        : `Videolänge ${lesson.duration} Min. Ab 90 % kannst du üben.`,
    };
  }
  if (!lesson.practiceCompleted) {
    return {
      href: path + "#praxis",
      label: "Zur Praxis",
      number: 2,
      title: "Praxis",
      description: "Löse die vier Aufgaben, um den Wissenstest freizuschalten.",
    };
  }
  return {
    href: path + "#wissenstest",
    label: "Zum Wissenstest",
    number: 3,
    title: "Wissenstest",
    description:
      "Mit vier von fünf richtigen Antworten bestehst du die Lektion.",
  };
}
