"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Play,
  RotateCcw,
} from "lucide-react";
import { Button, buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type QuizOption = { id: string; text: string };
type QuizQuestion = { id: string; text: string; options: QuizOption[] };
type QuizAttempt = { attemptId: string; questions: QuizQuestion[] };
type QuizResult = {
  score: number;
  total: number;
  passed: boolean;
  nextLessonSlug?: string;
  topicsToReview?: string[];
};

function parseAttempt(value: unknown): QuizAttempt | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.attemptId !== "string" ||
    !Array.isArray(record.questions) ||
    record.questions.length !== 5
  )
    return null;

  const questions: QuizQuestion[] = [];
  for (const item of record.questions) {
    if (!item || typeof item !== "object") return null;
    const question = item as Record<string, unknown>;
    if (
      typeof question.id !== "string" ||
      typeof question.text !== "string" ||
      !Array.isArray(question.options) ||
      question.options.length !== 4
    )
      return null;
    const options: QuizOption[] = [];
    for (const optionValue of question.options) {
      if (!optionValue || typeof optionValue !== "object") return null;
      const option = optionValue as Record<string, unknown>;
      if (typeof option.id !== "string" || typeof option.text !== "string")
        return null;
      options.push({ id: option.id, text: option.text });
    }
    questions.push({ id: question.id, text: question.text, options });
  }
  return { attemptId: record.attemptId, questions };
}

function parseResult(value: unknown): QuizResult | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.score !== "number" ||
    typeof record.total !== "number" ||
    typeof record.passed !== "boolean"
  )
    return null;
  return {
    score: record.score,
    total: record.total,
    passed: record.passed,
    nextLessonSlug:
      typeof record.nextLessonSlug === "string"
        ? record.nextLessonSlug
        : undefined,
    topicsToReview: Array.isArray(record.topicsToReview)
      ? record.topicsToReview.filter(
          (item): item is string => typeof item === "string",
        )
      : undefined,
  };
}

export function LessonQuiz({
  lessonId,
  lessonPosition,
  available,
  onPassed,
  published,
  alreadyPassed,
  nextLesson,
  practiceCompleted,
}: {
  lessonId: string;
  lessonPosition: number;
  available: boolean;
  onPassed?: () => void;
  published: boolean;
  alreadyPassed: boolean;
  nextLesson?: { href: string; title: string; position: number };
  practiceCompleted?: boolean;
}) {
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const headingRef = useRef<HTMLLegendElement>(null);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const questionActions = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const quizSectionId = `wissenstest-${lessonId}`;
  const startButtonId = `wissenstest-start-${lessonId}`;

  const startQuiz = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    setResult(null);
    setConfirming(false);
    try {
      const response = await fetch(
        `/api/quiz/${encodeURIComponent(lessonId)}/start`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lessonId }),
        },
      );
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        throw new Error(
          failure?.message || "Der Wissenstest konnte nicht gestartet werden.",
        );
      }
      const parsed = parseAttempt(await response.json());
      if (!parsed)
        throw new Error(
          "Der Wissenstest ist noch nicht vollständig freigegeben.",
        );
      setAttempt(parsed);
      setAnswers({});
      setCurrent(0);
    } catch (quizError) {
      setError(
        quizError instanceof Error
          ? quizError.message
          : "Der Wissenstest konnte nicht geladen werden.",
      );
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    // Arrow keys should keep moving between the question tabs.
    if (tabsRef.current?.contains(document.activeElement)) return;
    if (!attempt && !result) return;
    const heading =
      confirming || result ? summaryRef.current : headingRef.current;
    heading?.focus({ preventScroll: true });
    heading
      ?.closest("section")
      ?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [attempt, current, confirming, result]);

  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      questionActions.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [answers]);

  async function submitQuiz() {
    if (
      !attempt ||
      !confirming ||
      inFlight.current ||
      attempt.questions.some((item) => !answers[item.id])
    )
      return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/quiz/${encodeURIComponent(lessonId)}/submit`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: attempt.attemptId,
            answers: attempt.questions.map((question) => ({
              questionId: question.id,
              optionId: answers[question.id],
            })),
          }),
        },
      );
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        throw new Error(
          failure?.message ||
            "Deine Antworten konnten nicht ausgewertet werden.",
        );
      }
      const parsed = parseResult(await response.json());
      if (!parsed || parsed.total !== 5 || parsed.score < 0 || parsed.score > 5)
        throw new Error("Die Auswertung war unvollständig.");
      setResult(parsed);
      if (parsed.passed) onPassed?.();
      setAttempt(null);
      setConfirming(false);
    } catch (quizError) {
      setError(
        quizError instanceof Error
          ? quizError.message
          : "Deine Antworten konnten nicht übermittelt werden.",
      );
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (alreadyPassed || result?.passed) {
    const finalLesson = lessonPosition === 7;
    const nextHref = result?.nextLessonSlug
      ? `/schulung/lektion/${result.nextLessonSlug}`
      : nextLesson?.href;
    return (
      <section
        id={quizSectionId}
        className="rounded-2xl border border-success/20 bg-success/[.065] p-5 sm:p-8"
        aria-labelledby="quiz-complete-title"
      >
        {finalLesson ? (
          <Award aria-hidden="true" className="size-9 text-success" />
        ) : (
          <CheckCircle2 aria-hidden="true" className="size-9 text-success" />
        )}
        <h2
          id="quiz-complete-title"
          ref={summaryRef}
          tabIndex={-1}
          className="mt-4 font-serif text-2xl font-semibold text-navy focus:outline-none"
        >
          {finalLesson
            ? "Schulung erfolgreich abgeschlossen"
            : "Wissenstest bestanden"}
        </h2>
        {result?.passed && (
          <p className="mt-3 text-lg font-bold text-navy">
            {result.score} von {result.total} Fragen richtig
          </p>
        )}
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {finalLesson ? (
            "Alle sieben Lektionen sind geschafft. Prüfe deinen Namen für die Ausstellung oder lade dein fertiges Zertifikat herunter."
          ) : nextLesson ? (
            <>
              Weiter geht es mit <strong>„{nextLesson.title}“</strong>.
            </>
          ) : (
            "Diese Lektion ist abgeschlossen. Du kannst das Video und die Übungen jederzeit wiederholen."
          )}
        </p>
        <Link
          href={finalLesson ? "/zertifikat" : (nextHref ?? "/schulung")}
          className={buttonStyles({ variant: "primary", className: "mt-5" })}
        >
          {finalLesson
            ? "Zum Zertifikatsbereich"
            : nextHref
              ? `Weiter zu Lektion ${nextLesson?.position ?? lessonPosition + 1}`
              : "Zur Kursübersicht"}{" "}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </section>
    );
  }

  if (!published) {
    return (
      <section
        id={quizSectionId}
        className="rounded-2xl border border-line bg-white p-6 sm:p-8"
        aria-labelledby="quiz-unpublished-title"
      >
        <ClipboardCheck aria-hidden="true" className="size-8 text-gold" />
        <h2
          id="quiz-unpublished-title"
          className="mt-4 font-serif text-2xl font-semibold text-navy"
        >
          Wissenstest in Vorbereitung
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Der Wissenstest ist noch nicht verfügbar. Schau später noch einmal
          vorbei.
        </p>
      </section>
    );
  }

  if (!available) {
    return (
      <section
        id={quizSectionId}
        className="rounded-2xl border border-line bg-white p-6 sm:p-8"
        aria-labelledby="quiz-locked-title"
      >
        <span className="grid size-11 place-items-center rounded-full bg-navy/5 text-navy">
          <LockKeyhole aria-hidden="true" className="size-5" />
        </span>
        <h2
          id="quiz-locked-title"
          className="mt-4 font-serif text-2xl font-semibold text-navy"
        >
          Wissenstest noch gesperrt
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Erreiche 90&nbsp;% im Video und löse alle Aufgaben im Praxisteil.
        </p>
      </section>
    );
  }

  if (result) {
    return (
      <section
        id={quizSectionId}
        className="rounded-2xl border border-[#dbbf93] bg-[#fffaf2] p-5 sm:p-8"
        aria-labelledby="quiz-result-title"
      >
        <AlertCircle aria-hidden className="size-9 text-[#8a6737]" />
        <h2
          id="quiz-result-title"
          ref={summaryRef}
          tabIndex={-1}
          className="mt-4 font-serif text-2xl font-semibold text-navy focus:outline-none"
        >
          Noch nicht bestanden
        </h2>
        <p className="mt-3 text-lg font-bold text-navy">
          {result.score} von {result.total} Fragen richtig
        </p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Zum Bestehen brauchst du vier richtige Antworten. Du kannst den Test
          so oft wiederholen, wie du möchtest.
        </p>
        {!!result.topicsToReview?.length && (
          <ul className="mt-4 space-y-1 rounded-xl bg-white/80 p-4 text-sm leading-6 text-navy">
            {result.topicsToReview.map((topic) => (
              <li key={topic}>{topic}</li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => void startQuiz()} disabled={loading}>
            <RotateCcw aria-hidden className="size-4" />
            Wissenstest wiederholen
          </Button>
          <a
            href="#kursvideo"
            className={buttonStyles({ variant: "secondary" })}
          >
            <Play aria-hidden className="size-4" />
            Video noch einmal ansehen
          </a>
        </div>
      </section>
    );
  }

  if (!attempt) {
    return (
      <section
        id={quizSectionId}
        className="rounded-2xl border border-line bg-white p-6 shadow-card sm:p-8"
        aria-labelledby="quiz-ready-title"
      >
        {practiceCompleted && (
          <p className="mb-4 flex items-center gap-2 text-sm font-bold text-success">
            <CheckCircle2 className="size-5 shrink-0" aria-hidden />
            Praxis abgeschlossen und gespeichert
          </p>
        )}
        <h2
          id="quiz-ready-title"
          className="font-serif text-2xl font-semibold text-navy"
        >
          Wissenstest zu Lektion {lessonPosition}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Wähle für jede der fünf Fragen eine Antwort. Vor der Abgabe kannst du
          alles noch einmal prüfen. Mit vier richtigen Antworten bestehst du den
          Test.
        </p>
        {error ? (
          <p
            className="mt-4 flex items-start gap-2 text-sm text-danger"
            role="alert"
          >
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            {error}
          </p>
        ) : null}
        <Button
          id={startButtonId}
          className="mt-6"
          onClick={() => void startQuiz()}
          disabled={loading}
        >
          {loading ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <ClipboardCheck aria-hidden="true" className="size-4" />
          )}
          {loading ? "Wissenstest wird geladen …" : "Wissenstest starten"}
        </Button>
      </section>
    );
  }

  if (confirming) {
    return (
      <section
        id={quizSectionId}
        aria-labelledby="confirm-title"
        className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-8"
      >
        <h2
          id="confirm-title"
          tabIndex={-1}
          ref={summaryRef}
          className="font-serif text-2xl font-semibold text-navy focus:outline-none"
        >
          Deine Antworten im Überblick
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Du kannst jede Antwort noch ändern. Erst wenn du abgibst, wird der
          Test ausgewertet.
        </p>
        <ol className="my-5 divide-y divide-line border-y border-line">
          {attempt.questions.map((item, index) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-x-5 py-4"
            >
              <div className="min-w-[min(100%,16rem)] flex-1 text-sm leading-6">
                <p className="font-bold text-navy">
                  {index + 1}. {item.text}
                </p>
                <p className="mt-1 text-muted">
                  {
                    item.options.find(
                      (option) => option.id === answers[item.id],
                    )?.text
                  }
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="min-h-11 px-1 text-sm underline underline-offset-4"
                aria-label={`Antwort auf Frage ${index + 1} ändern`}
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setCurrent(index);
                  setConfirming(false);
                }}
              >
                <Pencil size={15} aria-hidden /> Ändern
              </Button>
            </li>
          ))}
        </ol>
        {error && (
          <p role="alert" className="mb-4 text-sm text-danger">
            {error}
          </p>
        )}
        <Button
          className="w-full sm:w-auto"
          onClick={() => void submitQuiz()}
          disabled={submitting}
        >
          {submitting ? (
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
          ) : (
            <ClipboardCheck aria-hidden className="size-4" />
          )}
          {submitting ? "Wird ausgewertet …" : "Antworten abgeben"}
        </Button>
      </section>
    );
  }

  const question = attempt.questions[current];
  const answeredCount = Object.keys(answers).length;
  // Continue in order, then return to any question skipped via the tabs.
  const nextOpen = attempt.questions.findIndex(
    (item, index) => index > current && !answers[item.id],
  );
  const nextQuestion =
    nextOpen >= 0
      ? nextOpen
      : attempt.questions.findIndex(
          (item, index) => index < current && !answers[item.id],
        );
  return (
    <section
      id={quizSectionId}
      className="overflow-hidden rounded-2xl border border-line bg-white shadow-card"
      aria-labelledby="current-question-heading"
    >
      <div className="border-b border-line bg-[#f3ede5] px-4 py-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-navy">
            Frage {current + 1} von 5
          </p>
          <p className="text-xs font-semibold text-muted" aria-live="polite">
            {answeredCount} von 5 beantwortet
          </p>
        </div>
        <div
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-white"
          role="progressbar"
          aria-label="Quizfortschritt"
          aria-valuemin={0}
          aria-valuemax={5}
          aria-valuenow={answeredCount}
        >
          <div
            className="h-full rounded-full bg-gold transition-[width]"
            style={{ width: `${answeredCount * 20}%` }}
          />
        </div>
      </div>

      <div className="p-4 sm:p-8">
        <div
          ref={tabsRef}
          className="grid max-w-64 grid-cols-5 gap-1"
          role="tablist"
          aria-label="Fragen auswählen"
          onKeyDown={(event) => {
            const buttons = Array.from(
              event.currentTarget.querySelectorAll<HTMLButtonElement>("button"),
            );
            const focused = buttons.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            let target = focused;
            if (event.key === "ArrowRight") target = Math.min(4, focused + 1);
            else if (event.key === "ArrowLeft")
              target = Math.max(0, focused - 1);
            else if (event.key === "Home") target = 0;
            else if (event.key === "End") target = 4;
            else return;
            event.preventDefault();
            buttons[target]?.focus();
            setCurrent(target);
          }}
        >
          {attempt.questions.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`quiz-question-tab-${index}`}
              aria-controls="quiz-question-panel"
              aria-selected={current === index}
              aria-label={`Frage ${index + 1}${answers[item.id] ? ", beantwortet" : ", noch offen"}`}
              tabIndex={current === index ? 0 : -1}
              onClick={() => setCurrent(index)}
              className={cn(
                "grid h-11 place-items-center rounded-xl border text-sm font-extrabold transition-colors",
                current === index
                  ? "border-navy bg-navy text-white"
                  : answers[item.id]
                    ? "border-gold/60 bg-gold/10 text-navy"
                    : "border-line bg-white text-muted hover:border-navy/30",
              )}
            >
              {index + 1}
            </button>
          ))}
        </div>

        <div
          id="quiz-question-panel"
          role="tabpanel"
          aria-labelledby={`quiz-question-tab-${current}`}
        >
          <fieldset className="mt-5 min-w-0">
            <legend
              ref={headingRef}
              id="current-question-heading"
              tabIndex={-1}
              className="max-w-3xl font-serif text-xl leading-snug font-semibold text-navy focus:outline-none sm:text-2xl"
            >
              {question.text}
            </legend>
            <div className="mt-5 space-y-3">
              {question.options.map((option, index) => {
                const selected = answers[question.id] === option.id;
                return (
                  <label
                    key={option.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-2 rounded-xl border p-3 transition-colors sm:gap-4 sm:p-4",
                      selected
                        ? "border-navy bg-navy/[.045]"
                        : "border-line hover:border-navy/30 hover:bg-ivory/70",
                    )}
                  >
                    <input
                      type="radio"
                      name={`question-${question.id}`}
                      value={option.id}
                      checked={selected}
                      onChange={() =>
                        setAnswers((currentAnswers) => ({
                          ...currentAnswers,
                          [question.id]: option.id,
                        }))
                      }
                      className="mt-1 size-4 shrink-0 accent-[#1d2733]"
                    />
                    <span
                      className="hidden size-7 shrink-0 place-items-center sm:grid rounded-full border border-gold/35 bg-white text-xs font-extrabold text-[#795f35]"
                      aria-hidden="true"
                    >
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span className="pt-0.5 text-sm leading-6 text-ink">
                      {option.text}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div
          ref={questionActions}
          className="mt-6 flex scroll-mb-[calc(5.5rem+env(safe-area-inset-bottom))] flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between lg:scroll-mb-4"
        >
          {current > 0 && (
            <Button variant="ghost" onClick={() => setCurrent(current - 1)}>
              <ArrowLeft aria-hidden className="size-4" />
              Vorherige Frage
            </Button>
          )}
          <Button
            disabled={!answers[question.id]}
            onClick={() => {
              if (nextQuestion === -1) setConfirming(true);
              else setCurrent(nextQuestion);
            }}
            className="sm:ml-auto"
          >
            {nextQuestion === -1
              ? "Antworten prüfen"
              : nextQuestion === current + 1
                ? "Nächste Frage"
                : `Weiter zu Frage ${nextQuestion + 1}`}
            <ArrowRight aria-hidden className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
