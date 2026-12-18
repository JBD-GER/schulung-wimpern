"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CirclePlay,
  ListChecks,
  LockKeyhole,
  MousePointer2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LessonQuiz } from "./lesson-quiz";
import { SecureVideoPlayer } from "./secure-video-player";

interface FlowProps {
  lessonId: string;
  lessonPosition: number;
  taskCount: number;
  lessonTitle: string;
  watchedPercent: number;
  watchedSeconds: number;
  videoAvailable: boolean;
  videoCompleted: boolean;
  practiceCompleted: boolean;
  legacyCompleted: boolean;
  quizPassed: boolean;
  quizPublished: boolean;
  quizAvailable: boolean;
  adminPreview: boolean;
  courseCompleted: boolean;
  notes: ReactNode;
  children: ReactNode;
}

export function LessonFlow({
  lessonId,
  lessonPosition,
  taskCount,
  lessonTitle,
  watchedPercent,
  watchedSeconds,
  videoAvailable,
  videoCompleted,
  practiceCompleted,
  legacyCompleted,
  quizPassed,
  quizPublished,
  quizAvailable,
  adminPreview,
  courseCompleted,
  notes,
  children,
}: FlowProps) {
  const router = useRouter();
  const stepsNav = useRef<HTMLElement>(null);
  const [unlocked, setUnlocked] = useState(false);
  const onVideoCompleted = useCallback(() => {
    setUnlocked(true);
    // Practice data is only rendered after the server confirms the video.
    router.refresh();
  }, [router]);
  useEffect(() => {
    // Streaming can deliver the lesson after the browser resolves the hash.
    const hash = window.location.hash;
    if (!["#kursvideo", "#praxis", "#wissenstest"].includes(hash)) return;
    const frame = requestAnimationFrame(() => {
      if (window.location.hash !== hash) return;
      stepsNav.current?.parentElement
        ?.querySelector(hash)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [lessonId]);
  const videoDone = videoCompleted || unlocked;
  const passed = courseCompleted || quizPassed;
  const ready = videoDone || adminPreview || passed || legacyCompleted;
  // Imported lessons may still take their first quiz with a new video receipt.
  const quizReady =
    quizAvailable || (videoDone && legacyCompleted && quizPublished);
  const steps = [
    {
      href: "#kursvideo",
      label: "Video",
      icon: CirclePlay,
      done: videoDone,
      open: true,
    },
    {
      href: "#praxis",
      label: "Praxis",
      icon: MousePointer2,
      done: practiceCompleted,
      open: ready,
    },
    {
      href: "#wissenstest",
      label: "Wissenstest",
      icon: ListChecks,
      done: passed,
      open: quizReady || passed,
    },
  ];
  return (
    <>
      <nav
        ref={stepsNav}
        className={cn(
          "mb-5 grid gap-1.5 sm:gap-3",
          adminPreview ? "grid-cols-2" : "grid-cols-3",
        )}
        aria-label="Lektionsschritte"
      >
        {steps.slice(0, adminPreview ? 2 : 3).map((step, index) => {
          const Icon = step.done ? Check : step.open ? step.icon : LockKeyhole;
          return (
            <a
              href={step.href}
              key={step.href}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[.68rem] font-bold transition hover:border-gold sm:flex-row sm:gap-2 sm:text-sm",
                step.done
                  ? "border-success/20 bg-success/[.07] text-success"
                  : step.open
                    ? "border-navy bg-navy text-white"
                    : "border-line bg-white text-muted",
              )}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span>
                <span className="hidden sm:inline">{index + 1}. </span>
                {step.label}
              </span>
              <span className="sr-only">
                {step.done
                  ? "Abgeschlossen"
                  : step.open
                    ? "Verfügbar"
                    : "Noch gesperrt"}
              </span>
            </a>
          );
        })}
      </nav>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        {videoAvailable ? (
          <SecureVideoPlayer
            lessonId={lessonId}
            lessonTitle={lessonTitle}
            initialWatchedPercent={watchedPercent}
            initialWatchedSeconds={watchedSeconds}
            videoCompleted={videoDone || passed}
            previewMode={adminPreview}
            onVideoCompleted={onVideoCompleted}
          />
        ) : (
          <section
            id="kursvideo"
            className="flex aspect-video min-h-56 flex-col items-center justify-center rounded-2xl bg-navy p-6 text-center text-white"
          >
            <CirclePlay size={32} className="mb-3 text-[#e4c59a]" aria-hidden />
            <h2 className="font-serif text-2xl font-semibold">
              {process.env.NODE_ENV === "development"
                ? "Lokale Kursvorschau"
                : "Video in Vorbereitung"}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-white/85">
              {process.env.NODE_ENV === "development"
                ? "In der lokalen Vorschau sind die Originalvideos nicht eingebunden."
                : "Dieses Video ist noch nicht verfügbar. Bitte schau später noch einmal vorbei."}
            </p>
            {ready && (
              <a
                className="mt-3 inline-flex min-h-11 items-center gap-2 font-bold text-[#edd2ab]"
                href="#praxis"
              >
                Zur Praxisaufgabe <MousePointer2 size={17} aria-hidden />
              </a>
            )}
          </section>
        )}
        {notes}
      </div>
      <div id="praxis" className="mt-6">
        {ready ? (
          (children ?? (
            <p className="p-5 text-sm" role="status">
              Die Aufgaben werden freigeschaltet.{" "}
              <button
                className="font-semibold underline"
                type="button"
                onClick={() => router.refresh()}
              >
                Erneut laden
              </button>
            </p>
          ))
        ) : (
          <section
            aria-labelledby="locked-practice-heading"
            className="flex items-start gap-4 rounded-2xl border border-line bg-white p-5 sm:p-7"
          >
            <LockKeyhole
              aria-hidden
              className="mt-1 size-5 shrink-0 text-muted"
            />
            <div>
              <h2
                id="locked-practice-heading"
                className="font-serif text-xl font-semibold text-navy"
              >
                Praxisaufgabe noch gesperrt
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Sobald du im Video 90 % erreicht hast, kannst du das Gelernte in{" "}
                {taskCount} Aufgaben ausprobieren.
              </p>
            </div>
          </section>
        )}
      </div>
      {!adminPreview ? (
        <div id="wissenstest" className="mt-6">
          <LessonQuiz
            lessonId={lessonId}
            lessonPosition={lessonPosition}
            available={quizReady}
            published={quizPublished}
            alreadyPassed={passed}
            onPassed={() => router.refresh()}
          />
        </div>
      ) : null}
    </>
  );
}
