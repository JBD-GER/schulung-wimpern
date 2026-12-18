export type VersionedLearningProgress = {
  course_version: string | null;
  watched_seconds: number;
  video_completed: boolean;
  practice_completed_at?: string | null;
  quiz_passed: boolean;
  legacy_completed: boolean;
};

export function progressForCourseVersion<T extends VersionedLearningProgress>(
  progress: T | null | undefined,
  currentCourseVersion: string,
): T | null {
  if (!progress) return null;
  if (progress.course_version === currentCourseVersion) return progress;
  if (!progress.legacy_completed) return null;

  return {
    ...progress,
    course_version: null,
    watched_seconds: 0,
    video_completed: false,
    practice_completed_at: null,
    quiz_passed: false,
    legacy_completed: true,
  };
}

/** A previous pass or imported completion remains valid, without inventing evidence. */
export function practiceSatisfied(
  progress: Pick<
    VersionedLearningProgress,
    "practice_completed_at" | "quiz_passed" | "legacy_completed"
  > | null,
) {
  return Boolean(
    progress?.practice_completed_at ||
    progress?.quiz_passed ||
    progress?.legacy_completed,
  );
}
