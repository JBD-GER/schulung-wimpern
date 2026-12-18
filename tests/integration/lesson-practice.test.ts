// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LESSONS } from "@/data/course";
import { getPractice } from "@/data/practice";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  lesson: vi.fn(),
  unlocked: vi.fn(),
  enrollment: vi.fn(),
  rpc: vi.fn(),
  admin: false,
}));

vi.mock("@/lib/server/auth", () => ({
  requireUser: async () => ({ id: "learner" }),
  isAdminUser: async () => state.admin,
}));
vi.mock("@/lib/server/access", () => ({
  assertLessonUnlocked: state.unlocked,
  requireEnrollment: state.enrollment,
  enrollmentHasDurableCompletion: (row: {
    completed_course_version: string | null;
  }) => Boolean(row.completed_course_version),
}));
vi.mock("@/lib/server/rate-limit", () => ({ enforceRateLimit: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  getSupabaseAdmin: () => ({
    from: (table: string) => {
      if (table !== "lessons") throw new Error(table);
      const query = { eq: () => query, maybeSingle: state.lesson };
      return { select: () => query };
    },
    rpc: state.rpc,
  }),
}));

import { POST } from "@/app/api/practice/[lessonId]/route";
import { HttpError } from "@/lib/server/http";

const lessonId = "30000000-0000-4000-8000-000000000001";
const slug = LESSONS[1].slug;
const correct = getPractice(2).tasks.map((task) => task.solution);

function send(data: unknown = { answers: correct }) {
  return POST(
    new Request(`http://localhost:3000/api/practice/${lessonId}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify(data),
    }),
    { params: Promise.resolve({ lessonId }) },
  );
}

describe("Praxisaufgaben", () => {
  beforeEach(() => {
    state.admin = false;
    state.lesson.mockReset().mockResolvedValue({
      data: { id: lessonId, slug, position: 1, course_id: "course" },
      error: null,
    });
    state.enrollment
      .mockReset()
      .mockResolvedValue({ completed_course_version: null });
    state.unlocked.mockReset().mockResolvedValue(undefined);
    state.rpc.mockReset().mockResolvedValue({ data: true, error: null });
  });

  it("prüft die Lösungen über den Slug auch nach einer Umsortierung und sendet nur einen Nachweis an die DB", async () => {
    const response = await send();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ completed: true });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(state.unlocked).toHaveBeenCalledWith("learner", lessonId);
    expect(state.enrollment).toHaveBeenCalledWith("learner", "course");
    expect(state.rpc).toHaveBeenCalledWith("record_lesson_practice", {
      learner_id: "learner",
      target_lesson_id: lessonId,
      target_slug: slug,
    });
  });

  it.each([
    { answers: correct.slice(1) },
    { answers: [[9], ...correct.slice(1)] },
    { answers: getPractice(1).tasks.map((task) => task.solution) },
  ])("verwirft fehlende, falsche und fremde Lösungen", async (body) => {
    expect((await send(body)).status).toBe(422);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("akzeptiert keine selbst gemeldete Freigabe", async () => {
    expect((await send({ answers: correct, completed: true })).status).toBe(
      400,
    );
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("prüft die Videofreigabe in der Speichertransaktion", async () => {
    state.rpc.mockResolvedValueOnce({ data: false, error: null });
    const response = await send();
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "video_incomplete",
    });
  });

  it("speichert weder in der Vorschau noch nach Kursabschluss", async () => {
    state.admin = true;
    expect((await send()).status).toBe(403);
    state.admin = false;
    state.enrollment.mockResolvedValueOnce({
      completed_course_version: "2026.1",
    });
    expect((await send()).status).toBe(403);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("verweigert den Zugriff auf gesperrte Lektionen", async () => {
    state.unlocked.mockRejectedValueOnce(
      new HttpError(403, "Gesperrt", "lesson_locked"),
    );
    expect((await send()).status).toBe(403);
    expect(state.rpc).not.toHaveBeenCalled();
  });
});
