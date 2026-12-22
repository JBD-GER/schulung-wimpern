"use client";

import {
  ArrowRight,
  Check,
  CircleCheck,
  CircleX,
  Lightbulb,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DemoOfferLink } from "./demo-offer-link";
import { LashEye, LASH_MAPS, LOOK_NAMES, type LashStyle } from "./lash-eye";
import styles from "./studio-demo.module.css";

type Scene = {
  day: string;
  phase: string;
  title: string;
  quote: string;
  prompt: string;
  hint: string;
  compare: [string, string];
  options: { text: string; look?: LashStyle; feedback: string }[];
  solution: number;
  next: string;
};

const scenes: Scene[] = [
  {
    day: "Tag 1",
    phase: "Beratung",
    title: "Welcher Look passt zu Mia?",
    quote:
      "Ich möchte, dass meine Augen offener wirken. Ein lang gezogener Look nach außen ist mir zu viel.",
    prompt: "Wie verteilst du die Längen?",
    hint: "Wähle einen Verlauf und schau, wie sich Mias Blick verändert.",
    compare: ["Natur", "Entwurf"],
    options: [
      {
        text: "Außen am längsten",
        look: "outer",
        feedback: "Das zieht den Blick nach außen. Gib der Mitte mehr Länge.",
      },
      {
        text: "In der Mitte am längsten",
        look: "center",
        feedback:
          "Genau! Die längsten Wimpern über der Pupille öffnen Mias Blick.",
      },
      {
        text: "Fast gleichmäßig verteilt",
        look: "even",
        feedback: "Die Mitte fällt kaum auf. Wähle dort die größte Länge.",
      },
    ],
    solution: 1,
    next: "Zu Mias Nachricht",
  },
  {
    day: "Tag 10",
    phase: "Nachricht",
    title: "Mia meldet sich wieder.",
    quote:
      "Auf einer Seite ist schon eine kleine Lücke. Hast du da weniger Wimpern geklebt?",
    prompt: "Was antwortest du Mia zuerst?",
    hint: "Vergleiche die markierte Stelle mit dem ersten Tag.",
    compare: ["Tag 1", "Tag 10"],
    options: [
      {
        text: "„Du schläfst wahrscheinlich auf dieser Seite.“",
        feedback:
          "Das ist eine Vermutung. Frag Mia, seit wann sie die Lücke sieht.",
      },
      {
        text: "„Da habe ich zu wenig geklebt. Ich fülle das auf.“",
        feedback:
          "An Tag 1 war keine Lücke zu sehen. Frag, seit wann sie auffällt.",
      },
      {
        text: "„Danke fürs Melden! Seit wann fällt dir das auf? Schauen wir es uns zusammen an.“",
        feedback: "Gut reagiert! Du fragst nach und lässt die Ursache offen.",
      },
    ],
    solution: 2,
    next: "Zum Auffülltermin",
  },
  {
    day: "Tag 21",
    phase: "Auffüllen",
    title: "Gleiche Form, etwas dezenter.",
    quote:
      "Die Form vom letzten Mal gefällt mir richtig gut. Geht das auch eine Spur kürzer?",
    prompt: "Welchen Entwurf zeigst du Mia?",
    hint: "Achte auf die Kontur über der Pupille.",
    compare: ["Erster Look", "Entwurf"],
    options: [
      {
        text: "Mittig betont, insgesamt kürzer",
        look: "soft",
        feedback: "Genau! Die Wimpern sind kürzer, die Mitte bleibt betont.",
      },
      {
        text: "Längere Spitzen in der Mitte",
        look: "bold",
        feedback: "Die Form passt. Kürze jetzt die Wimpern insgesamt.",
      },
      {
        text: "Den Schwerpunkt nach außen legen",
        look: "outer",
        feedback:
          "Mia mag die Form. Betone weiter die Mitte und kürze die Wimpern.",
      },
    ],
    solution: 0,
    next: "Beide Looks vergleichen",
  },
];

function MiniMap({ look }: { look: LashStyle }) {
  return (
    <svg viewBox="0 0 56 26" aria-hidden="true" className={styles.miniMap}>
      {LASH_MAPS[look].map((length, i) => (
        <rect
          key={i}
          x={i * 11 + 2}
          y={24 - length * 17}
          width="8"
          height={length * 17}
          rx="2.5"
          fill="currentColor"
          opacity={0.38 + length * 0.47}
        />
      ))}
    </svg>
  );
}

export function StudioDemo({
  onReplay,
  onFirstChoice,
  onComplete,
}: {
  onReplay?: () => void;
  onFirstChoice?: () => void;
  onComplete?: () => void;
}) {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [amount, setAmount] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const feedbackId = useId();
  const tipId = useId();
  const scene = scenes[step];
  const selected = choice === null ? null : scene?.options[choice];
  const correct = choice === scene?.solution;
  const retry = !!selected && !correct;

  const original = step === 0 ? "natural" : "center";
  const draft = scene ? (selected?.look ?? original) : "soft";
  const comparison = scene?.compare ?? ["Tag 1", "Tag 21"];
  const canCompare = !scene || step === 1 || !!selected?.look;
  const lengths = LASH_MAPS[original].map(
    (start, i) => start + (LASH_MAPS[draft][i] - start) * (amount / 100),
  );
  const before = step === 0 ? "Mias Naturwimpern" : "Mias erster Look";
  const after = step === 1 ? "Die kleine Lücke" : LOOK_NAMES[draft];
  const caption =
    amount === 0 ? before : amount === 100 ? after : "Im Vergleich";

  function showScene(index: number) {
    setStep(index);
    setChoice(null);
    setAmount(index === 1 || index === scenes.length ? 100 : 0);
    if (index === 0 && onReplay) {
      onReplay();
      return;
    }
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      card.current?.scrollIntoView?.({ block: "start" });
    });
  }

  return (
    <div
      className={styles.card}
      ref={card}
      role="group"
      aria-labelledby={titleId}
    >
      <div className={styles.layout}>
        <div className={styles.art}>
          <div className={styles.toolbar}>
            <span className={styles.eyebrow}>
              Mia · {scene?.day ?? "Vergleich"}
            </span>
            {scene && (
              <button
                type="button"
                className={styles.reset}
                onClick={() => showScene(0)}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Neu starten
              </button>
            )}
          </div>
          <LashEye
            className={styles.eye}
            styleName={amount === 0 ? original : draft}
            lengths={lengths}
            gap={step === 1 ? amount / 100 : false}
            label={`Mias Auge – ${step === 1 && amount ? "kleine Lücke im äußeren Drittel" : caption}`}
          />
          <div className={styles.comparison}>
            <p className={styles.caption} data-comparing={canCompare}>
              {caption}
            </p>
            {canCompare ? (
              <div className={styles.controls}>
                <button
                  type="button"
                  onClick={() => setAmount(0)}
                  aria-pressed={amount === 0}
                >
                  {comparison[0]}
                </button>
                <input
                  aria-label={`${comparison[0]} mit ${comparison[1]} vergleichen`}
                  type="range"
                  min={0}
                  max={100}
                  value={amount}
                  aria-valuetext={
                    amount === 0
                      ? comparison[0]
                      : amount === 100
                        ? comparison[1]
                        : `${amount} Prozent ${comparison[1]}`
                  }
                  onChange={(event) =>
                    setAmount(event.currentTarget.valueAsNumber)
                  }
                />
                <button
                  type="button"
                  onClick={() => setAmount(100)}
                  aria-pressed={amount === 100}
                >
                  {comparison[1]}
                </button>
              </div>
            ) : (
              <p className={styles.preview}>
                Wähle einen Look zum Vergleichen.
              </p>
            )}
          </div>
        </div>

        <div className={styles.panel} key={step}>
          <div className={styles.progress}>
            <span className={styles.eyebrow}>
              {scene
                ? `0${step + 1} / 03 · ${scene.phase}`
                : "03 / 03 · Geschafft"}
            </span>
            <div className={styles.segments} aria-hidden="true">
              {scenes.map(({ day }, i) => (
                <span
                  key={day}
                  data-complete={i < step || (i === step && correct)}
                  data-current={i === step}
                />
              ))}
            </div>
          </div>
          <h3 ref={heading} id={titleId} tabIndex={-1} className={styles.title}>
            {scene?.title ?? "Mias neuer Look steht!"}
          </h3>
          {scene ? (
            <>
              <div className={styles.message}>
                <span aria-hidden="true">M</span>
                <blockquote>„{scene.quote}“</blockquote>
              </div>
              <fieldset>
                <legend className={styles.prompt}>{scene.prompt}</legend>
                <div className={styles.choices}>
                  {scene.options.map((option, i) => {
                    const active = choice === i;
                    const wrong = retry && active;
                    const tip = retry && i === scene.solution;
                    return (
                      <button
                        type="button"
                        key={option.text}
                        className={styles.choice}
                        aria-pressed={active}
                        data-wrong={wrong || undefined}
                        aria-describedby={
                          active ? feedbackId : tip ? tipId : undefined
                        }
                        data-tip={tip || undefined}
                        onClick={() => {
                          setChoice(i);
                          if (i !== scene.solution)
                            setMistakes((count) => count + 1);
                          if (option.look) setAmount(100);
                          if (step === 0 && choice === null) onFirstChoice?.();
                        }}
                      >
                        {/* Replay the animation without replacing the focused button. */}
                        <span
                          className={styles.choiceBody}
                          key={wrong ? mistakes : 0}
                        >
                          {option.look && <MiniMap look={option.look} />}
                          <span>{option.text}</span>
                          <span className={styles.mark} aria-hidden="true">
                            {wrong ? (
                              <X size={13} strokeWidth={3} />
                            ) : tip ? (
                              <Lightbulb size={14} strokeWidth={2.5} />
                            ) : (
                              active && <Check size={13} strokeWidth={3} />
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <span id={tipId} hidden>
                Empfohlene Antwort
              </span>
              <div
                id={feedbackId}
                className={styles.feedback}
                data-correct={correct}
                data-retry={retry}
                role="status"
                aria-atomic="true"
              >
                {correct ? (
                  <CircleCheck size={17} aria-hidden />
                ) : retry ? (
                  <CircleX size={17} aria-hidden />
                ) : (
                  <Sparkles size={17} aria-hidden />
                )}
                <span key={mistakes}>
                  {retry && <strong>Nicht ganz. </strong>}
                  {selected?.feedback ?? scene.hint}
                </span>
              </div>
              <Button
                className="mt-auto w-full"
                disabled={!correct}
                onClick={() => {
                  showScene(step + 1);
                  if (step + 1 === scenes.length) onComplete?.();
                }}
              >
                {scene.next}
                <ArrowRight size={17} aria-hidden="true" />
              </Button>
            </>
          ) : (
            <>
              <ul className={styles.summary}>
                {[
                  [
                    "Beratung",
                    "Mit den längsten Wimpern über der Pupille hast du Mias Augenmitte betont.",
                  ],
                  [
                    "Rückfrage",
                    "Du hast nachgefragt, wann Mia die kleine Lücke zuerst aufgefallen ist.",
                  ],
                  [
                    "Auffüllen",
                    "Du hast die Längen gekürzt und den Schwerpunkt beibehalten.",
                  ],
                ].map(([title, detail]) => (
                  <li key={title}>
                    <CircleCheck size={20} aria-hidden="true" />
                    <p>
                      <strong>{title}</strong>
                      {detail}
                    </p>
                  </li>
                ))}
              </ul>
              <p className={styles.note}>
                Mia ist eine fiktive Kundin. Im Studio stimmst du die Längen auf
                die echten Naturwimpern ab und übst die Handgriffe praktisch.
              </p>
              <div className={styles.actions}>
                <DemoOfferLink demo={onComplete ? "mia" : undefined} />
                <Button variant="ghost" onClick={() => showScene(0)}>
                  <RotateCcw size={15} aria-hidden="true" /> Fall wiederholen
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
