import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Clock3,
  Download,
  LockKeyhole,
} from "lucide-react";
import { CourseNavigation } from "@/components/course/course-navigation";
import { LessonFlow } from "@/components/course/lesson-flow";
import { lessonStep } from "@/components/course/lesson-step";
import { ButtonLink } from "@/components/ui/button";
import {
  AdminPreviewNotice,
  DataNotice,
  LessonStatus,
} from "@/components/dashboard/ui";
import { loadLesson } from "@/components/dashboard/data";
import { getPractice } from "@/data/practice";
import { LESSONS } from "@/data/course";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const lesson = LESSONS.find((item) => item.slug === slug);
  return {
    title: lesson ? lesson.title : "Lektion",
    robots: { index: false, follow: false },
  };
}

export default async function LessonPage({ params }: PageProps) {
  const { slug } = await params;
  const original = LESSONS.find((item) => item.slug === slug);
  if (!original) notFound();

  const data = await loadLesson(slug);
  const lesson = data.lesson;
  const display = lesson ?? original;
  const practice = getPractice(original.position);
  const next = data.lessons.find(
    (item) => item.position === display.position + 1,
  );
  const current = data.lessons.find(
    (item) => item.status === "in_progress" || item.status === "available",
  );

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/schulung"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-navy hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" /> Kursplan
          </Link>
          <LessonStatus status={lesson?.status ?? "locked"} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-extrabold tracking-[.12em] text-[#805f2d] uppercase">
          Lektion {display.position} von {data.lessons.length}
          <span className="inline-flex items-center gap-1.5 font-semibold tracking-normal text-muted normal-case">
            <Clock3 aria-hidden className="size-4" />
            {display.duration} Min.
          </span>
        </div>
        <h1 className="mt-2 max-w-4xl font-serif text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.14] font-semibold tracking-[-.03em] text-pretty text-navy">
          {display.title}
        </h1>
      </header>

      {data.adminPreview ? (
        <div className="mb-5">
          <AdminPreviewNotice />
        </div>
      ) : null}
      {lesson?.legacyCompleted &&
      !lesson.quizPassed &&
      !data.courseCompleted ? (
        <div className="mb-5">
          <DataNotice>
            Dein bisheriger Abschluss bleibt gültig. Du kannst freiwillig üben
            und nach 90 % Videofortschritt den Test ablegen.
          </DataNotice>
        </div>
      ) : null}
      {data.unlocked && lesson?.id ? (
        <LessonFlow
          key={data.practiceDraftKey ?? lesson.id}
          lessonId={lesson.id}
          lessonPosition={lesson.position}
          lessonTitle={lesson.title}
          taskCount={practice.tasks.length}
          practice={
            lesson.videoCompleted ||
            lesson.legacyCompleted ||
            lesson.quizPassed ||
            data.adminPreview ||
            data.courseCompleted
              ? practice
              : null
          }
          practiceDraftKey={data.practiceDraftKey}
          nextLesson={
            next && next.status !== "locked"
              ? {
                  href: lessonStep(next).href,
                  position: next.position,
                  title: next.title,
                }
              : undefined
          }
          watchedPercent={lesson.watchedPercent}
          watchedSeconds={lesson.watchedSeconds}
          videoAvailable={data.videoAvailable}
          videoCompleted={lesson.videoCompleted}
          practiceCompleted={lesson.practiceCompleted}
          legacyCompleted={lesson.legacyCompleted}
          quizPassed={lesson.quizPassed}
          quizAvailable={data.quizAvailable}
          quizPublished={data.quizPublished}
          adminPreview={data.adminPreview}
          courseCompleted={data.courseCompleted}
          notes={
            <aside
              key={lesson.id}
              className="overflow-hidden rounded-2xl border border-line bg-white p-5"
            >
              <h2 className="font-serif text-xl font-semibold text-navy">
                In dieser Lektion
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                {lesson.summary}
              </p>
              <details className="group mt-3 border-t border-line">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 pt-2 text-sm font-bold text-navy marker:hidden">
                  Themen ansehen{" "}
                  <ChevronDown
                    aria-hidden
                    className="size-4 group-open:rotate-180"
                  />
                </summary>
                <ul className="mt-2 list-disc space-y-2 pl-4 text-sm text-muted marker:text-gold">
                  {lesson.topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </details>
              {data.materials.length ? (
                <ul className="mt-3 border-t border-line pt-3">
                  {data.materials.map((material) => (
                    <li key={material.url}>
                      <a
                        href={material.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-h-11 items-center gap-2 text-sm font-semibold text-navy hover:underline"
                      >
                        <Download aria-hidden className="size-4 shrink-0" />
                        {material.title}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </aside>
          }
        />
      ) : (
        <section className="rounded-2xl border border-line bg-white p-6 text-center">
          <LockKeyhole className="mx-auto size-6 text-muted" aria-hidden />
          <h2 className="mt-3 font-serif text-xl font-semibold text-navy">
            Diese Lektion ist noch gesperrt
          </h2>
          <p className="mt-2 text-sm text-muted">
            {data.loadFailed
              ? "Lade die Seite erneut. Der Lernstand konnte gerade nicht geprüft werden."
              : !data.available
                ? "Für dein Konto ist derzeit kein Schulungszugang aktiv."
                : "Bestehe zuerst den Wissenstest der vorherigen Lektion mit mindestens vier richtigen Antworten."}
          </p>
          {current && data.available && !data.loadFailed && (
            <ButtonLink className="mt-5" href={lessonStep(current).href}>
              Weiter mit Lektion {current.position}{" "}
              <ArrowRight size={16} aria-hidden />
            </ButtonLink>
          )}
        </section>
      )}
      <div className="mt-6">
        <CourseNavigation lessons={data.lessons} currentSlug={slug} />
      </div>
    </div>
  );
}
