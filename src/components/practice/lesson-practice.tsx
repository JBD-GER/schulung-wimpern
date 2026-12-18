import { getPractice } from "@/data/practice";
import { PracticePlayer } from "./practice-player";

export function LessonPractice({
  position,
  lessonId,
  completed,
  readOnly,
}: {
  position: number;
  lessonId: string;
  completed: boolean;
  readOnly?: boolean;
}) {
  return (
    <PracticePlayer
      key={lessonId}
      practice={getPractice(position)}
      lessonId={lessonId}
      completed={completed}
      readOnly={readOnly}
    />
  );
}
