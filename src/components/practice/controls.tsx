import { Check, Minus, Plus, X } from "lucide-react";
import { LashEye } from "@/components/studio/lash-eye";
import type { PracticeTask } from "@/data/practice";
import { Direction, Isolation } from "./macro";
import { Application } from "./application";
import { Sorting } from "./sorting";
import { Gap, Match } from "./visual-tasks";
import { Consultation } from "./consultation";
import s from "./practice.module.css";

type ControlsProps = {
  task: PracticeTask;
  value: number[];
  change: (value: number[]) => void;
  retryHintId?: string;
};

export function initialValue(task: PracticeTask) {
  switch (task.kind) {
    case "map":
      return [...task.start];
    case "climate":
      return [18, 35];
    case "angle":
      return [0];
    default:
      return [];
  }
}

function Range({
  label,
  value,
  min,
  max,
  step,
  unit,
  invalid,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  invalid?: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <label className={s.range}>
      <span>
        {label}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-valuetext={value + unit}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
      <span aria-hidden="true">
        <small>
          {min}
          {unit}
        </small>
        <small>
          {max}
          {unit}
        </small>
      </span>
    </label>
  );
}

export function Controls({ task, value, change, retryHintId }: ControlsProps) {
  const review = Boolean(retryHintId);
  const wrongAt = (index: number) =>
    review && task.solution[index] !== value[index];
  function adjust(index: number, n: number) {
    change(value.map((v, i) => (i === index ? n : v)));
  }
  if (task.kind === "application")
    return <Application value={value} change={change} />;
  if (task.kind === "sort")
    return (
      <Sorting
        value={value}
        change={change}
        bins={task.bins}
        cards={task.cards}
        variant={task.variant}
        wrongAt={wrongAt}
      />
    );
  if (task.kind === "match")
    return (
      <Match
        value={value}
        change={change}
        terms={task.terms}
        descriptions={task.descriptions}
        wrongAt={wrongAt}
      />
    );
  if (task.kind === "gap")
    return <Gap value={value} change={change} retryHintId={retryHintId} />;
  if (task.kind === "chat")
    return <Consultation task={task} value={value} change={change} />;
  if (task.kind === "map")
    return (
      <div className={s.mapping}>
        <LashEye
          styleName="center"
          lengths={value.map((level) => 0.04 + level * 0.33)}
          label={`Längenverlauf von innen nach außen in Stufen: ${value.join(", ")}`}
        />
        <div className={s.mapGrid}>
          {value.map((level, i) => (
            <div key={i} data-invalid={wrongAt(i)}>
              <button
                type="button"
                aria-label={`Zone ${i + 1} verlängern`}
                disabled={level >= 4}
                onClick={() => adjust(i, level + 1)}
              >
                <Plus size={17} />
              </button>
              <output aria-label={`Zone ${i + 1}`}>{level}</output>
              <button
                type="button"
                aria-label={`Zone ${i + 1} kürzen`}
                disabled={level <= 1}
                onClick={() => adjust(i, level - 1)}
              >
                <Minus size={17} />
              </button>
            </div>
          ))}
        </div>
        <div className={s.scale}>
          <span>Innen</span>
          <span>Mitte</span>
          <span>Außen</span>
        </div>
      </div>
    );
  if (task.kind === "isolate")
    return (
      <Isolation
        occupied={task.occupied}
        selection={value[0]}
        retryHintId={retryHintId}
        select={(i) => change([i])}
      />
    );
  if (task.kind === "angle")
    return (
      <div className={s.sliders}>
        <Direction angle={value[0]} target={task.target} />
        <Range
          label="Neigung"
          value={value[0]}
          min={-35}
          max={35}
          step={5}
          unit="°"
          invalid={review}
          onChange={(n) => change([n])}
        />
      </div>
    );
  if (task.kind === "climate")
    return (
      <div className={s.sliders}>
        <Range
          label="Raumtemperatur"
          value={value[0]}
          min={15}
          max={30}
          step={1}
          unit=" °C"
          invalid={wrongAt(0)}
          onChange={(n) => adjust(0, n)}
        />
        <Range
          label="Luftfeuchte"
          value={value[1]}
          min={25}
          max={75}
          step={5}
          unit=" %"
          invalid={wrongAt(1)}
          onChange={(n) => adjust(1, n)}
        />
      </div>
    );
  return (
    <div className={s.options}>
      <p>
        {task.kind === "order"
          ? "Tippe die Schritte der Reihe nach an. Erneutes Tippen entfernt einen Schritt."
          : task.kind === "select"
            ? "Wähle zwei passende Karten."
            : "Wähle eine Antwort."}
      </p>
      {task.options.map((option, i) => {
        const index = value.indexOf(i);
        const wrong =
          review &&
          index !== -1 &&
          (task.kind === "select"
            ? !task.solution.includes(i)
            : task.solution[index] !== i);
        return (
          <button
            type="button"
            key={option}
            aria-pressed={index !== -1}
            data-wrong={wrong || undefined}
            aria-describedby={wrong ? retryHintId : undefined}
            onClick={() => {
              if (task.kind === "choice") change([i]);
              else
                change(
                  index !== -1 ? value.filter((n) => n !== i) : [...value, i],
                );
            }}
          >
            <span>
              {index === -1 ? null : task.kind === "order" ? (
                index + 1
              ) : wrong ? (
                <X size={16} aria-hidden />
              ) : (
                <Check size={16} aria-hidden />
              )}
            </span>
            {option}
          </button>
        );
      })}
    </div>
  );
}
