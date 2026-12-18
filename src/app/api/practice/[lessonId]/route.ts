import { z } from "zod";

import { LESSONS } from "@/data/course";
import { checkPractice } from "@/data/practice-key";
import {
  assertLessonUnlocked,
  enrollmentHasDurableCompletion,
  requireEnrollment,
} from "@/lib/server/access";
import { isAdminUser, requireUser } from "@/lib/server/auth";
import {
  HttpError,
  assertSameOrigin,
  jsonError,
  noStoreHeaders,
  readJson,
} from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { videoTokenSchema } from "@/lib/validation/learning";

const submission = z.strictObject({
  answers: z.array(z.array(z.number().int()).max(32)).min(1).max(16),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { lessonId } = videoTokenSchema.parse(await context.params);
    await enforceRateLimit({
      bucket: "lesson-practice",
      subject: user.id,
      maximum: 60,
      windowSeconds: 600,
    });
    const { answers } = submission.parse(await readJson(request));
    const admin = getSupabaseAdmin();
    const { data: lesson, error } = await admin
      .from("lessons")
      .select("id,course_id,slug")
      .eq("id", lessonId)
      .eq("status", "published")
      .maybeSingle();
    if (error)
      throw new HttpError(503, "Die Lektion ist gerade nicht verfügbar.");
    // The CMS can reorder lessons. The original slug identifies the exercise.
    const original = LESSONS.find(({ slug }) => slug === lesson?.slug);
    if (!lesson || !original)
      throw new HttpError(404, "Übung nicht gefunden.", "not_found");
    const enrollment = await requireEnrollment(user.id, lesson.course_id);
    if (
      enrollmentHasDurableCompletion(enrollment) ||
      (await isAdminUser(user))
    ) {
      throw new HttpError(
        403,
        "In dieser Ansicht wird kein Fortschritt gespeichert.",
        "read_only",
      );
    }
    await assertLessonUnlocked(user.id, lessonId);
    if (!checkPractice(original.position, answers)) {
      throw new HttpError(
        422,
        "Prüfe deine Lösungen noch einmal.",
        "incorrect_practice",
      );
    }
    const result = await admin.rpc("record_lesson_practice", {
      learner_id: user.id,
      target_lesson_id: lessonId,
      target_slug: lesson.slug,
    });
    if (result.error?.code === "42501")
      throw new HttpError(
        403,
        "Die Übung ist nicht mehr freigegeben.",
        "read_only",
      );
    if (result.error)
      throw new HttpError(503, "Die Übung konnte nicht gespeichert werden.");
    if (result.data !== true)
      throw new HttpError(
        409,
        "Erreiche zuerst 90 % im aktuellen Video.",
        "video_incomplete",
      );
    return Response.json({ completed: true }, { headers: noStoreHeaders() });
  } catch (error) {
    return jsonError(error);
  }
}
