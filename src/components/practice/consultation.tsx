import { useId, useRef, useState } from "react";
import { CheckCheck, Send, Undo2, X } from "lucide-react";
import { LashEye } from "@/components/studio/lash-eye";
import type { PracticeTask } from "@/data/practice";
import { MistakeHint } from "./mistake-hint";
import s from "./consultation.module.css";

type Props = {
  task: Extract<PracticeTask, { kind: "chat" }>;
  value: number[];
  change: (answer: number[]) => void;
};

export function Consultation({ task, value, change }: Props) {
  const hintId = useId();
  const [attempt, setAttempt] = useState<{
    answers: number[];
    choice: number;
  }>();
  const conversation = useRef<HTMLDivElement>(null);
  const index = value.length;
  const message = task.messages[index];
  const last = task.messages[index - 1]?.replies[value[index - 1]];
  const wrong = attempt?.answers === value ? attempt.choice : undefined;

  function update(answer: number[]) {
    setAttempt(undefined);
    change(answer);
    requestAnimationFrame(() => {
      const view = conversation.current;
      view?.focus({ preventScroll: true });
      if (view && view.getBoundingClientRect().top < 80)
        view.scrollIntoView?.({ block: "start" });
    });
  }

  return (
    <div className={s.chat}>
      <div className={s.top}>
        <span className={s.avatar} aria-hidden="true">
          N
        </span>
        <div>
          <strong>Nina</strong>
          <p>
            {message
              ? `Nachricht ${index + 1} von ${task.messages.length}`
              : "Gespräch beendet"}
          </p>
        </div>
        <button
          type="button"
          aria-label="Letzte Antwort zurücknehmen"
          disabled={!index}
          onClick={() => update(value.slice(0, -1))}
        >
          <Undo2 size={17} aria-hidden="true" />
        </button>
      </div>
      <div
        className={s.thread}
        role="log"
        aria-label="Übungschat mit Nina"
        tabIndex={-1}
        ref={conversation}
      >
        <div className={s.turn} key={index}>
          {last ? (
            <p className={s.sent}>
              <span className="sr-only">Deine Antwort. </span>
              {last.text}
              <CheckCheck size={16} aria-hidden="true" />
            </p>
          ) : (
            <figure className={s.look}>
              <LashEye
                styleName="outer"
                lengths={[0.37, 0.7, 1.03, 1.36, 1.03]}
                label="Ninas Entwurf mit Betonung kurz vor dem äußeren Augenwinkel"
              />
              <figcaption>Dein Entwurf</figcaption>
            </figure>
          )}
          <p className={s.received}>{message?.text ?? task.closing}</p>
        </div>
      </div>
      {message && (
        <div className={s.responses}>
          <strong>Deine Antwort</strong>
          {message.replies.map((reply, i) => (
            <div key={reply.text}>
              <button
                type="button"
                aria-pressed={i === wrong}
                data-wrong={i === wrong || undefined}
                aria-describedby={i === wrong ? hintId : undefined}
                onClick={() => {
                  if (task.solution[index] === i) update([...value, i]);
                  else setAttempt({ answers: value, choice: i });
                }}
              >
                {reply.text}
                {i === wrong ? (
                  <X size={17} aria-hidden />
                ) : (
                  <Send size={15} aria-hidden />
                )}
              </button>
              {i === wrong && attempt && (
                <div role="status">
                  <MistakeHint
                    id={hintId}
                    attempt={attempt}
                    message={reply.hint ?? task.hint}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
