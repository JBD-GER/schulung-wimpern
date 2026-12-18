import { ArrowRight, BookOpenCheck } from "lucide-react";
import { LessonCard } from "@/components/course/lesson-card";
import { lessonStep } from "@/components/course/lesson-step";
import { loadCourse } from "@/components/dashboard/data";
import {
  AdminPreviewNotice,
  DataNotice,
  ProgressBar,
} from "@/components/dashboard/ui";
import { ButtonLink } from "@/components/ui/button";
import { LESSONS } from "@/data/course";
import { getPractice } from "@/data/practice";
import styles from "@/components/dashboard/learner.module.css";

export const metadata = { title: "Dein Kursplan" };

export default async function CoursePage() {
  const data = await loadCourse();
  const current = data.currentLesson;
  const step = current && lessonStep(current);
  return (
    <div className="mx-auto max-w-6xl">
      <header>
        <p className={styles.eyebrow}>Wimpernverlängerung · 1:1-Technik</p>
        <h1 className="mt-2 font-serif text-[clamp(2rem,4vw,2.85rem)] leading-tight font-semibold tracking-[-.035em] text-navy">
          Dein Kursplan
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted sm:text-base sm:leading-7">
          Jede Lektion beginnt mit einem Video. Ab 90 % kannst du die vier
          Praxisaufgaben lösen. Mit vier von fünf richtigen Antworten im
          Wissenstest schaltest du die nächste Lektion frei.
        </p>
      </header>
      <div className="mt-6">
        {data.adminPreview ? (
          <AdminPreviewNotice />
        ) : data.loadFailed ? (
          <DataNotice>
            Dein Lernstand ist gerade nicht verfügbar. Lade die Seite in einem
            Moment erneut.
          </DataNotice>
        ) : !data.hasAccess ? (
          <DataNotice>
            Für dein Konto ist derzeit kein Schulungszugang aktiv.
          </DataNotice>
        ) : (
          <section
            aria-label="Kursfortschritt"
            className="flex flex-col gap-5 rounded-2xl bg-navy p-5 text-white sm:flex-row sm:items-center sm:gap-8 sm:p-7"
          >
            <div className="min-w-0 flex-1">
              <ProgressBar
                value={data.progressPercent}
                label={`${data.completedCount} von ${data.lessons.length} Lektionen abgeschlossen`}
                inverse
              />
              {current && step ? (
                <div className="mt-5">
                  <p className="text-xs font-bold text-[#ecd5ae]">
                    Lektion {current.position} · Schritt {step.number} von 3 ·{" "}
                    {step.title}
                  </p>
                  <h2 className="mt-1 font-serif text-lg leading-snug font-semibold sm:text-xl">
                    {current.title}
                  </h2>
                </div>
              ) : (
                <p className="mt-3 text-xs leading-5 text-white/80">
                  {data.course.learningScope}
                </p>
              )}
            </div>
            {current && step ? (
              <ButtonLink
                href={step.href}
                variant="gold"
                className="shrink-0 bg-[#ecd5ae] hover:bg-[#f4e3c9]"
              >
                {step.label}
                <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
            ) : data.courseCompleted ? (
              <ButtonLink href="/zertifikat" variant="gold">
                Zum Zertifikat <BookOpenCheck aria-hidden className="size-4" />
              </ButtonLink>
            ) : null}
          </section>
        )}
      </div>
      <section className="mt-7 space-y-4" aria-label="Lektionen">
        {data.lessons.map((lesson) => {
          const original = LESSONS.find((item) => item.slug === lesson.slug);
          return (
            <LessonCard
              key={lesson.slug}
              lesson={lesson}
              practiceTitle={
                original ? getPractice(original.position).title : undefined
              }
            />
          );
        })}
      </section>
    </div>
  );
}
