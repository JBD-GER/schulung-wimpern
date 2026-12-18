"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CirclePlay,
  ListChecks,
  LockKeyhole,
  MousePointer2,
} from "lucide-react";
import { PracticePlayer } from "@/components/practice/practice-player";
import { buttonStyles } from "@/components/ui/button";
import type { Practice } from "@/data/practice";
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
  practice: Practice | null;
  practiceDraftKey?: string;
  nextLesson?: { href: string; title: string; position: number };
}

type Step = "kursvideo" | "praxis" | "wissenstest";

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
  practice,
  practiceDraftKey,
  nextLesson,
}: FlowProps) {
  const router = useRouter();
  const stepsNav = useRef<HTMLElement>(null);
  const [videoSaved, setVideoSaved] = useState(false);
  const [practiceSaved, setPracticeSaved] = useState(false);
  const [testPassed, setTestPassed] = useState(false);
  const passed = courseCompleted || quizPassed || testPassed;
  const videoDone = videoCompleted || videoSaved;
  const practiceDone = practiceCompleted || practiceSaved;
  const practiceOpen = videoDone || adminPreview || passed || legacyCompleted;
  const quizReady =
    quizAvailable ||
    (videoDone && (practiceSaved || legacyCompleted) && quizPublished);
  const quizOpen =
    !adminPreview && (passed || quizReady || (videoDone && practiceDone));
  const resume: Step =
    adminPreview || passed || legacyCompleted || !videoDone
      ? "kursvideo"
      : practiceDone
        ? "wissenstest"
        : "praxis";

  // Choose the next step on entry. Refreshing progress must never interrupt playback.
  const [selected, setSelected] = useState<Step>(resume);
  const steps = [
    {
      id: "kursvideo",
      label: "Video",
      icon: CirclePlay,
      done: videoDone,
      open: true,
    },
    {
      id: "praxis",
      label: "Praxis",
      icon: MousePointer2,
      done: practiceDone,
      open: practiceOpen,
    },
    {
      id: "wissenstest",
      label: "Wissenstest",
      icon: ListChecks,
      done: passed,
      open: quizOpen,
    },
  ] as const;
  const visibleSteps = steps.slice(0, adminPreview ? 2 : 3);
  const active =
    visibleSteps.find((step) => step.id === selected && step.open)?.id ??
    resume;

  function showStep(step: Step) {
    setSelected(step);
    requestAnimationFrame(() => {
      const nav = stepsNav.current;
      nav
        ?.querySelector<HTMLElement>('[aria-current="step"]')
        ?.focus({ preventScroll: true });
      nav?.scrollIntoView?.({ block: "start", behavior: "instant" });
    });
  }

  const followHash = useEffectEvent(() => {
    const hash = window.location.hash;
    const target = visibleSteps.find((step) => "#" + step.id === hash);
    if (hash && !target?.open) {
      // A stale bookmark must not skip a prerequisite, even after a later refresh.
      window.history.replaceState(null, "", "#" + resume);
    }
    showStep(target?.open ? target.id : resume);
  });

  useEffect(() => {
    const handleChange = () => followHash();
    if (window.location.hash) handleChange();
    window.addEventListener("hashchange", handleChange);
    return () => window.removeEventListener("hashchange", handleChange);
  }, [lessonId]);

  const onVideoCompleted = useCallback(() => {
    setVideoSaved(true);
    // The server only includes exercises in the response after checking the video receipt.
    router.refresh();
  }, [router]);

  function onPracticeCompleted() {
    setPracticeSaved(true);
    window.history.replaceState(null, "", "#wissenstest");
    showStep("wissenstest");
    router.refresh();
  }

  const goToQuiz = quizOpen && !passed;
  const continueLink = (
    <a href={goToQuiz ? "#wissenstest" : "#praxis"} className={buttonStyles()}>
      {goToQuiz
        ? "Zum Wissenstest"
        : practiceDone
          ? "Praxis wiederholen"
          : "Zur Praxis"}
      <ArrowRight size={16} aria-hidden />
    </a>
  );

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
        {visibleSteps.map((step, index) => {
          const current = step.id === active;
          const Icon = step.done ? Check : step.open ? step.icon : LockKeyhole;
          const content = (
            <>
              <Icon aria-hidden className="size-4 shrink-0" />
              <span>
                {index + 1}. {step.label}
              </span>
              <span className="sr-only">
                {step.done
                  ? "Abgeschlossen"
                  : step.open
                    ? "Verfügbar"
                    : "Noch gesperrt"}
              </span>
            </>
          );
          const style = cn(
            "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[.65rem] font-bold transition sm:flex-row sm:gap-2 sm:text-sm",
            current
              ? "border-navy bg-navy text-white"
              : step.done
                ? "border-success/20 bg-success/[.07] text-success"
                : "border-line bg-white text-muted",
            step.open && "hover:border-gold",
          );
          return step.open ? (
            <a
              key={step.id}
              href={"#" + step.id}
              aria-current={current ? "step" : undefined}
              className={style}
            >
              {content}
            </a>
          ) : (
            <span key={step.id} aria-disabled="true" className={style}>
              {content}
            </span>
          );
        })}
      </nav>
      {/* Unmount the iframe on exit so that audio stops and pending progress is flushed. */}
      {active === "kursvideo" && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div>
            {videoAvailable ? (
              <SecureVideoPlayer
                lessonId={lessonId}
                lessonTitle={lessonTitle}
                initialWatchedPercent={watchedPercent}
                initialWatchedSeconds={watchedSeconds}
                videoCompleted={videoDone || passed}
                previewMode={adminPreview}
                onVideoCompleted={onVideoCompleted}
                taskCount={taskCount}
              >
                {practiceOpen && continueLink}
              </SecureVideoPlayer>
            ) : (
              <section
                id="kursvideo"
                className="flex aspect-video min-h-56 flex-col items-center justify-center rounded-2xl bg-navy p-6 text-center text-white"
              >
                <CirclePlay
                  size={32}
                  className="mb-3 text-[#e4c59a]"
                  aria-hidden
                />
                <h2 className="font-serif text-2xl font-semibold">
                  Video in Vorbereitung
                </h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-white/85">
                  Dieses Video ist noch nicht verfügbar. Bitte schau später noch
                  einmal vorbei.
                </p>
              </section>
            )}
            {!videoAvailable && practiceOpen && (
              <div className="mt-4">{continueLink}</div>
            )}
          </div>
          {notes}
        </div>
      )}
      {/* Keep partial answers when revisiting an earlier step in the same lesson. */}
      {practiceOpen && (
        <div id="praxis" hidden={active !== "praxis"}>
          {practice ? (
            <PracticePlayer
              practice={practice}
              lessonId={lessonId}
              completed={practiceDone}
              readOnly={adminPreview || passed || legacyCompleted}
              draftKey={practiceDraftKey}
              onCompleted={onPracticeCompleted}
              quizAvailable={quizOpen}
            />
          ) : (
            <p
              className="rounded-2xl border border-line bg-white p-5 text-sm"
              role="status"
            >
              Die Aufgaben werden geladen.{" "}
              <button
                className="font-semibold underline"
                type="button"
                onClick={() => router.refresh()}
              >
                Erneut laden
              </button>
            </p>
          )}
        </div>
      )}
      {quizOpen && (
        <div id="wissenstest" hidden={active !== "wissenstest"}>
          <LessonQuiz
            lessonId={lessonId}
            lessonPosition={lessonPosition}
            available={quizReady}
            practiceCompleted={practiceDone}
            published={quizPublished}
            alreadyPassed={passed}
            nextLesson={nextLesson}
            onPassed={() => {
              setTestPassed(true);
              router.refresh();
            }}
          />
        </div>
      )}
    </>
  );
}
