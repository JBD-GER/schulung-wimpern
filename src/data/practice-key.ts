import "server-only";
import { LESSONS } from "@/data/course";
import { getPractice } from "@/data/practice";
import { matchesTask } from "@/lib/practice-answer";

export function checkPractice(position: number, answers: unknown): boolean {
  if (
    !LESSONS.some((lesson) => lesson.position === position) ||
    !Array.isArray(answers)
  )
    return false;
  const { tasks } = getPractice(position);
  return (
    tasks.length === answers.length &&
    tasks.every((task, index) => matchesTask(task, answers[index]))
  );
}
