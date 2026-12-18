import type { PracticeTask } from "@/data/practice";

export function matchesTask(task: PracticeTask, answer: unknown): boolean {
  if (
    !Array.isArray(answer) ||
    answer.length !== task.solution.length ||
    !answer.every(Number.isSafeInteger)
  )
    return false;
  const values =
    task.kind === "select" ? [...answer].sort((a, b) => a - b) : answer;
  return task.solution.every((value, i) => values[i] === value);
}
