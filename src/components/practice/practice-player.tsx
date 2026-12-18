"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Check,
  CircleCheck,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import { Button, buttonStyles } from "@/components/ui/button";
import type { Practice, PracticeTask } from "@/data/practice";
import { matchesTask } from "@/lib/practice-answer";
import { Controls, initialValue } from "./controls";
import { MistakeHint } from "./mistake-hint";
import s from "./practice.module.css";

interface PlayerProps {
  practice: Practice;
  lessonId?: string;
  completed?: boolean;
  readOnly?: boolean;
  previewIndex?: number;
  onAdvance?: () => void;
  onCompleted?: () => void;
  quizAvailable?: boolean;
  draftKey?: string;
}

function nextAction(task: PracticeTask, count: number) {
  const left = task.solution.length - count;
  switch (task.kind) {
    case "select":
      return left === 1 ? "Wähle noch eine Karte." : null;
    case "order":
      return left === 1
        ? "Tippe auf den letzten Schritt."
        : `Wähle noch ${left} Schritte in der richtigen Reihenfolge.`;
    case "match":
      return left === 1
        ? "Ordne das letzte Paar zu."
        : `Ordne noch ${left} Paare zu.`;
    case "sort":
      return left === 1
        ? "Sortiere die letzte Karte."
        : `Sortiere noch ${left} Karten.`;
    case "application":
      return "Folge den Hinweisen am Übungsmodell, bis die Trennung geprüft ist.";
    case "chat":
      return "Antworte auf Ninas Nachricht.";
    case "gap":
      return "Tippe auf die Zone mit der Lücke.";
    case "isolate":
      return "Tippe auf die freie Naturwimper.";
  }
}

function restoreDraft(key: string, practice: Practice): number[][] | null {
  try {
    const stored = sessionStorage.getItem(key);
    if (!stored) return null;
    const answers: unknown = JSON.parse(stored);
    // A local draft can only resume an unfinished sequence.
    if (
      Array.isArray(answers) &&
      answers.length > 0 &&
      answers.length < practice.tasks.length &&
      answers.every((answer, i) => matchesTask(practice.tasks[i], answer))
    )
      return answers;
  } catch {
    // Storage may be disabled or contain an obsolete draft.
  }
  return null;
}

function storeDraft(key: string, answers: number[][] | null) {
  try {
    if (answers) sessionStorage.setItem(key, JSON.stringify(answers));
    else sessionStorage.removeItem(key);
  } catch {
    // The exercise and server submission still work without tab storage.
  }
}

export function PracticePlayer({
  practice,
  lessonId,
  completed,
  readOnly,
  previewIndex,
  onAdvance,
  onCompleted,
  quizAvailable = true,
  draftKey,
}: PlayerProps) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const footer = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState<number[][]>([]);
  const [value, setValue] = useState(() =>
    initialValue(practice.tasks[previewIndex ?? 0]),
  );
  const hintId = useId();
  const [feedback, setFeedback] = useState<
    "correct" | { answer: number[] } | null
  >(null);
  const [finished, setFinished] = useState(Boolean(completed));
  const [saved, setSaved] = useState(Boolean(completed));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const index = previewIndex ?? answers.length;
  const task = practice.tasks[index];
  const solved = feedback === "correct";
  const retry =
    feedback && feedback !== "correct" && feedback.answer === value
      ? feedback
      : null;
  const last = index === practice.tasks.length - 1;
  const preview = previewIndex !== undefined;
  const ready = value.length === task.solution.length;
  const storageKey =
    lessonId && !readOnly && !preview && !saved ? draftKey : undefined;
  const restored = useRef(false);

  useEffect(() => {
    if (!storageKey || restored.current) return;
    const frame = requestAnimationFrame(() => {
      restored.current = true;
      const draft = restoreDraft(storageKey, practice);
      if (!draft) return;
      setAnswers(draft);
      setValue(initialValue(practice.tasks[draft.length]));
    });
    return () => cancelAnimationFrame(frame);
  }, [storageKey, practice]);

  const canCheck =
    ready &&
    task.kind !== "angle" &&
    task.kind !== "map" &&
    task.kind !== "climate";
  useEffect(() => {
    if (!preview && (canCheck || feedback || error)) {
      footer.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [preview, canCheck, feedback, error]);

  function focusHeading() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView?.({ block: "start" });
    });
  }

  function reset() {
    setFeedback(null);
    setError("");
    setValue(initialValue(task));
  }

  async function advance() {
    if (saving) return;
    if (!solved) {
      setFeedback(matchesTask(task, value) ? "correct" : { answer: value });
      return;
    }
    if (preview) {
      onAdvance?.();
      return;
    }
    const next = [...answers, value];
    if (!last) {
      if (storageKey) storeDraft(storageKey, next);
      setAnswers(next);
      setFeedback(null);
      setValue(initialValue(practice.tasks[index + 1]));
      focusHeading();
      return;
    }
    if (!saved && !readOnly && lessonId) {
      setError("");
      setSaving(true);
      try {
        const response = await fetch(
          `/api/practice/${encodeURIComponent(lessonId)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answers: next }),
            signal: AbortSignal.timeout(20000),
          },
        );
        const data = await response.json();
        if (!response.ok || data?.completed !== true) {
          setError(
            typeof data?.message === "string" && data.message.trim()
              ? data.message
              : "Das Speichern ist fehlgeschlagen. Bitte versuche es erneut.",
          );
          return;
        }
      } catch {
        setError(
          "Deine Antworten sind noch hier. Prüfe deine Verbindung und speichere erneut.",
        );
        return;
      } finally {
        setSaving(false);
      }
      if (storageKey) storeDraft(storageKey, null);
      setSaved(true);
      if (onCompleted) {
        setFinished(true);
        onCompleted();
        return;
      }
      router.refresh();
    }
    setFinished(true);
    focusHeading();
  }

  return (
    <div className={s.game}>
      <header>
        <span>{practice.title}</span>
        <div
          role="group"
          aria-label={`Aufgabe ${finished ? practice.tasks.length : index + 1} von ${practice.tasks.length}`}
        >
          {practice.tasks.map((t, i) => (
            <span
              key={t.title}
              data-on={finished || i === index || (!preview && i < index)}
            >
              {finished ||
              (!preview && i < index) ||
              (i === index && solved) ? (
                <Check size={15} aria-hidden />
              ) : (
                i + 1
              )}
            </span>
          ))}
        </div>
      </header>
      {finished ? (
        <div className={s.completed}>
          <Award size={40} aria-hidden />
          <h2 tabIndex={-1} ref={heading}>
            Praxis abgeschlossen
          </h2>
          <p>
            Alle {practice.tasks.length} Aufgaben sind gelöst. Du kannst sie
            jederzeit wiederholen.
          </p>
          <div className={s.actions}>
            {!readOnly && quizAvailable && (
              <a href="#wissenstest" className={buttonStyles()}>
                Zum Wissenstest <ArrowRight size={16} aria-hidden />
              </a>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                setFinished(false);
                setAnswers([]);
                setFeedback(null);
                setValue(initialValue(practice.tasks[0]));
                focusHeading();
              }}
            >
              <RotateCcw size={16} /> Noch einmal üben
            </Button>
          </div>
        </div>
      ) : (
        <div className={s.body}>
          <div className={s.prompt}>
            <p className={s.kicker}>
              Praxis · Aufgabe {index + 1} von {practice.tasks.length}
            </p>
            <h2 tabIndex={-1} ref={heading}>
              {task.title}
            </h2>
            <p>{task.prompt}</p>
          </div>
          <fieldset
            disabled={solved || saving}
            className={s.board}
            aria-label={task.title}
            aria-describedby={retry ? hintId : undefined}
          >
            <Controls
              task={task}
              value={value}
              change={setValue}
              retryHintId={retry ? hintId : undefined}
            />
          </fieldset>
          <div className={s.footer} ref={footer}>
            <div role="status" aria-label="Rückmeldung" aria-live="polite">
              {retry ? (
                <MistakeHint id={hintId} attempt={retry} message={task.hint} />
              ) : task.kind === "select" && value.length > 2 ? (
                <p>Wähle eine Karte ab, bis genau zwei übrig sind.</p>
              ) : feedback ? (
                <div className={s.feedback} data-correct={solved || undefined}>
                  {solved ? (
                    <CircleCheck size={20} aria-hidden />
                  ) : (
                    <Lightbulb size={20} aria-hidden />
                  )}
                  <p>
                    {solved && <strong>Richtig! </strong>}
                    {solved ? task.lesson : task.hint}
                  </p>
                </div>
              ) : null}
              {!preview && value.length < task.solution.length && (
                <p className={s.guidance}>{nextAction(task, value.length)}</p>
              )}
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <div className={s.actions}>
              <Button
                className="grow"
                disabled={!ready || saving}
                onClick={advance}
              >
                {saving
                  ? "Speichert …"
                  : error
                    ? "Erneut speichern"
                    : !solved
                      ? "Antwort prüfen"
                      : preview || !last
                        ? "Nächste Aufgabe"
                        : saved || readOnly
                          ? "Übung abschließen"
                          : "Praxis abschließen"}
                <ArrowRight size={16} aria-hidden />
              </Button>
              <Button
                variant="ghost"
                aria-label="Aufgabe zurücksetzen"
                title="Aufgabe zurücksetzen"
                disabled={saving}
                onClick={reset}
              >
                <RotateCcw size={17} aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
