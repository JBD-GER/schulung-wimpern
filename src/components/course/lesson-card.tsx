"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  CirclePlay,
  ListChecks,
  MousePointer2,
} from "lucide-react";
import { useId, useState } from "react";
import { LessonStatus, ProgressBar } from "@/components/dashboard/ui";
import type { LessonSummary } from "@/components/dashboard/data";
import { cn } from "@/lib/utils";
import { lessonStep } from "./lesson-step";

const SUMMARY_PREVIEW_CHARACTERS = 140;

function ExpandableSummary({
  summary,
  lessonTitle,
}: {
  summary: string;
  lessonTitle: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const expandable = summary.length > SUMMARY_PREVIEW_CHARACTERS;
  const visibleSummary =
    expandable && !expanded
      ? `${summary.slice(0, SUMMARY_PREVIEW_CHARACTERS)}…`
      : summary;

  return (
    <div className="mt-3">
      <p id={contentId} className="text-sm leading-6 text-muted">
        {visibleSummary}
      </p>
      {expandable ? (
        <button
          type="button"
          className="pointer-events-auto mt-2 inline-flex min-h-10 items-center rounded-full border border-gold/30 bg-ivory px-2.5 py-1 text-[0.68rem] font-extrabold text-navy transition-colors hover:border-gold/60 hover:bg-beige/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          aria-expanded={expanded}
          aria-controls={contentId}
          aria-label={`${expanded ? "Weniger anzeigen" : "Mehr lesen"}: ${lessonTitle}`}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? "Weniger anzeigen" : "Mehr lesen"}
        </button>
      ) : null}
    </div>
  );
}

export function LessonCard({
  lesson,
  practiceTitle,
}: {
  lesson: LessonSummary;
  practiceTitle?: string;
}) {
  const unlocked = lesson.status !== "locked";
  const step = lessonStep(lesson);
  const items = [
    {
      label: `Video · ${lesson.duration} Min.`,
      Icon: CirclePlay,
      done: lesson.videoCompleted,
    },
    {
      label: practiceTitle ? `Praxis · ${practiceTitle}` : "Praxis",
      Icon: MousePointer2,
      done: lesson.practiceCompleted,
    },
    {
      label: "Wissenstest · 5 Fragen",
      Icon: ListChecks,
      done: lesson.quizPassed,
    },
  ];
  return (
    <article
      className={cn(
        "relative rounded-2xl border bg-white p-5 transition sm:p-6",
        unlocked
          ? "border-gold/40 hover:border-gold hover:shadow-card"
          : "border-line",
      )}
      aria-label={unlocked ? undefined : `${lesson.title} – gesperrt`}
    >
      {unlocked ? (
        <Link
          href={step.href}
          className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-gold"
          aria-label={`${lesson.title} · ${step.label}`}
        />
      ) : null}
      <div className="pointer-events-none relative grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_13rem] md:gap-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-extrabold tracking-[.13em] text-[#805f2d] uppercase">
              Lektion {String(lesson.position).padStart(2, "0")}
            </span>
            <LessonStatus status={lesson.status} />
          </div>
          <h2 className="mt-3 font-serif text-xl leading-snug font-semibold text-pretty text-navy sm:text-2xl">
            {lesson.title}
          </h2>
          <ExpandableSummary
            summary={lesson.summary}
            lessonTitle={lesson.title}
          />
        </div>
        <div className="border-t border-line pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5">
          <ol className="space-y-2.5 text-xs leading-5 font-semibold text-muted">
            {items.map(({ label, Icon, done }, index) => {
              const next = unlocked && step.number === index + 1;
              const Indicator = done ? Check : Icon;
              return (
                <li
                  className={cn(
                    "flex items-start gap-2",
                    done && "text-success",
                    next && "font-extrabold text-navy",
                  )}
                  aria-current={next ? "step" : undefined}
                  key={label}
                >
                  <Indicator aria-hidden className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {label}
                    {done ? <span className="sr-only"> · Erledigt</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
          {lesson.status === "in_progress" && !lesson.videoCompleted ? (
            <ProgressBar
              value={lesson.watchedPercent}
              label="Videofortschritt"
              className="mt-4"
            />
          ) : null}
          {unlocked ? (
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-navy">
              {step.label} <ArrowRight aria-hidden className="size-4" />
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
