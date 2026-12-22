"use client";
import { useId, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, RotateCcw } from "lucide-react";
import { Application } from "@/components/practice/application";
import { Button } from "@/components/ui/button";
import { demoCompleted, demoStarted } from "@/lib/client/funnel";
import { DemoOfferLink } from "./demo-offer-link";
import { StudioDemo } from "./studio-demo";

const steps = [
  "Modellwimper isolieren",
  "Eine Extension aufnehmen",
  "Basis in Kleber tauchen",
  "Am Schaft ansetzen",
  "Pinzetten lösen",
  "Trennung kontrollieren",
];

export function Probelektion() {
  const [technique, setTechnique] = useState(true);
  const [value, setValue] = useState<number[]>([]);
  const [expanded, setExpanded] = useState(false);
  const selector = useRef<HTMLDivElement>(null);
  const listId = useId();
  const done = value.length === steps.length;

  function changeTechnique(next: number[]) {
    if (!technique) return;
    setValue(next);
    // Choosing the tweezers only arms the tool. A successful hand movement
    // advances the sequence, while undoing a step shortens it.
    if (next.length !== value.length + 1) return;
    if (next.length === 1) demoStarted("lash");
    if (next.length === steps.length) demoCompleted("lash");
  }

  function showSelector() {
    requestAnimationFrame(() => {
      selector.current
        ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
        ?.focus({ preventScroll: true });
      selector.current?.scrollIntoView?.({ block: "start" });
    });
  }

  function chooseDemo(showTechnique: boolean) {
    setTechnique(showTechnique);
    setExpanded(false);
    showSelector();
  }
  return (
    <div id="probelektion">
      <div className="mb-5 flex justify-center" ref={selector}>
        <div
          className="flex items-center rounded-full border border-line bg-white p-1 text-[.8rem] font-bold text-navy sm:text-sm"
          role="group"
          aria-label="Probelektion auswählen"
        >
          {["Wimper setzen", "Mias Styling"].map((name, i) => (
            <button
              type="button"
              className="min-h-11 cursor-pointer rounded-full px-4 transition-colors aria-pressed:bg-navy aria-pressed:text-white sm:px-7"
              key={name}
              onClick={() => chooseDemo(i === 0)}
              aria-pressed={technique === (i === 0)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div
        hidden={!technique}
        className="rounded-3xl border border-line bg-white shadow-soft"
      >
        <div className="grid items-center gap-5 p-2 min-[450px]:p-5 md:grid-cols-[1.13fr_1fr] lg:gap-10 lg:p-8">
          <Application value={value} change={changeTechnique} />
          <div className="px-3 pb-5 sm:px-6 md:py-4">
            <h3 className="font-serif text-[1.65rem] leading-tight font-semibold tracking-tight text-navy lg:text-4xl">
              {done
                ? "Deine erste Wimper sitzt!"
                : "Die 1:1-Technik in sechs Schritten"}
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted">
              {done
                ? "Du hast die Nachbarwimpern freigehalten und eine einzelne Extension gesetzt. Probiere jetzt aus, wie du Mias Look gestaltest."
                : "Am vorbereiteten Übungsstreifen ist die mittlere Wimper noch frei. Wähle dein Werkzeug und folge den Hinweisen im Modell."}
            </p>
            {done && (
              <button
                type="button"
                className="my-3 flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 text-sm font-bold text-success md:hidden"
                aria-controls={listId}
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                <Check size={16} aria-hidden />
                Alle sechs Schritte geschafft
                <ChevronDown
                  size={16}
                  aria-hidden
                  className={expanded ? "rotate-180" : ""}
                />
              </button>
            )}
            <ol
              id={listId}
              className={`my-5 divide-y divide-line border-y border-line ${done && !expanded ? "hidden md:block" : ""}`}
            >
              {steps.map((step, i) => (
                <li
                  className="flex min-h-11 items-center gap-3 py-2 text-sm font-medium text-muted aria-current:font-extrabold aria-current:text-navy"
                  key={step}
                  aria-current={i === value.length ? "step" : undefined}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i < value.length ? "bg-success/10 text-success" : i === value.length ? "bg-navy text-white" : "bg-ivory text-muted"}`}
                  >
                    {i < value.length ? (
                      <Check aria-label="Erledigt" size={14} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            {done ? (
              <div className="flex flex-wrap gap-3">
                <Button
                  className="w-full cursor-pointer px-3 md:hidden"
                  onClick={() => chooseDemo(false)}
                >
                  Mias Styling ausprobieren <ArrowRight size={16} aria-hidden />
                </Button>
                <DemoOfferLink demo={technique ? "lash" : undefined} />
                <button
                  type="button"
                  className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm font-bold text-navy"
                  onClick={() => {
                    setValue([]);
                    chooseDemo(true);
                  }}
                >
                  <RotateCcw size={16} aria-hidden />
                  Erneut üben
                </button>
              </div>
            ) : (
              <p className="text-xs leading-5 text-muted">
                Vereinfachte Simulation. Die Handgriffe mit der Pinzette übst du
                anschließend am realen Übungsmodell.
              </p>
            )}
          </div>
        </div>
      </div>
      <div hidden={technique}>
        <StudioDemo
          onReplay={showSelector}
          onFirstChoice={technique ? undefined : () => demoStarted("mia")}
          onComplete={technique ? undefined : () => demoCompleted("mia")}
        />
      </div>
    </div>
  );
}
