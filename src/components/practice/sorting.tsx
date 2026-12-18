"use client";

import {
  ArrowLeft,
  ArrowRight,
  MoveHorizontal,
  ShieldCheck,
  Thermometer,
  Undo2,
  X,
} from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import s from "./sorting.module.css";

type SortingProps = {
  cards: readonly string[];
  bins: readonly [string, string];
  value: number[];
  change: (value: number[]) => void;
  variant?: "client" | "product";
  wrongAt?: (index: number) => boolean;
};

type Swipe = {
  id: number;
  x: number;
  y: number;
  threshold: number;
  index: number;
};

export function Sorting({
  cards,
  bins,
  value,
  change,
  variant = "client",
  wrongAt,
}: SortingProps) {
  const hint = useId();
  const swipe = useRef<Swipe | null>(null);
  const stack = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const index = value.length;
  const complete = index === cards.length;
  const Icon = variant === "client" ? ShieldCheck : Thermometer;
  const active = Math.abs(offset) < 1 ? null : offset < 0 ? 0 : 1;

  function cancel() {
    swipe.current = null;
    setOffset(0);
  }

  function sort(side: number) {
    if (complete || stack.current?.closest("fieldset:disabled")) return;
    cancel();
    change([...value, side]);
  }

  function undo() {
    if (!index || stack.current?.closest("fieldset:disabled")) return;
    cancel();
    change(value.slice(0, -1));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || complete) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    if (!event.repeat) sort(event.key === "ArrowLeft" ? 0 : 1);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    const target = event.currentTarget;
    if (
      event.button !== 0 ||
      !event.isPrimary ||
      swipe.current ||
      target.closest("fieldset:disabled")
    )
      return;
    target.setPointerCapture(event.pointerId);
    swipe.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      threshold: Math.max(40, Math.min(72, target.clientWidth * 0.21)),
      index,
    };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = swipe.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (
      drag.index !== index ||
      (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx))
    ) {
      cancel();
      return;
    }
    const progress = dx / drag.threshold;
    if (event.type === "pointerup") {
      if (Math.abs(progress) >= 1) sort(progress < 0 ? 0 : 1);
      else cancel();
      return;
    }
    setOffset(Math.max(-1.6, Math.min(1.6, progress)));
  }

  return (
    <div
      className={s.sorting}
      ref={stack}
      role="group"
      aria-label="Karten sortieren"
      onKeyDown={onKeyDown}
    >
      <div className={s.toolbar}>
        <div className={s.progress}>
          <span>
            {index} von {cards.length} sortiert
          </span>
          <div aria-hidden="true">
            {cards.map((_, i) => (
              <i key={i} data-filled={i < index} />
            ))}
          </div>
        </div>
        <button
          type="button"
          disabled={!index}
          onClick={undo}
          className={s.undo}
        >
          <Undo2 size={16} aria-hidden /> Zurücknehmen
        </button>
      </div>
      <span className="sr-only" role="status" aria-atomic="true">
        {complete
          ? "Alle Karten sind sortiert."
          : `Karte ${index + 1} von ${cards.length}. ${cards[index]}`}
      </span>
      {complete ? (
        <ol className={s.summary} aria-label="Deine Zuordnung">
          {cards.map((text, i) => (
            <li key={i}>
              <span data-side={value[i]} data-wrong={wrongAt?.(i)}>
                {wrongAt?.(i) ? (
                  <X size={14} aria-label="Falsch zugeordnet" />
                ) : value[i] === 0 ? (
                  <ArrowLeft size={14} aria-hidden />
                ) : (
                  <ArrowRight size={14} aria-hidden />
                )}
                {bins[value[i]]}
              </span>
              {text}
            </li>
          ))}
        </ol>
      ) : (
        <>
          <div
            className={s.deck}
            role="group"
            aria-label="Kartenstapel"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={move}
            onPointerCancel={cancel}
            onLostPointerCapture={cancel}
          >
            {cards.map((text, i) => (
              <div
                key={i}
                className={s.card}
                aria-hidden={i !== index}
                data-depth={i - index}
                data-side={value[i]}
                style={
                  i === index && offset !== 0
                    ? {
                        transform: `translateX(${offset * 19}%) rotate(${offset * 5}deg)`,
                        transition: "none",
                      }
                    : undefined
                }
              >
                <div className={s.label}>
                  <Icon size={18} strokeWidth={1.7} aria-hidden />
                  {variant === "client" ? "Karte" : "Messung"}{" "}
                  {String(i + 1).padStart(2, "0")}
                </div>
                <p className={variant === "product" ? s.reading : undefined}>
                  {text}
                </p>
                <MoveHorizontal size={22} strokeWidth={1.6} aria-hidden />
              </div>
            ))}
          </div>
          <div className={s.buttons}>
            {bins.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-describedby={hint}
                aria-keyshortcuts={i === 0 ? "ArrowLeft" : "ArrowRight"}
                data-side={i}
                data-active={active === i}
                onClick={() => sort(i)}
              >
                {i === 0 && <ArrowLeft size={18} aria-hidden />}
                {name}
                {i === 1 && <ArrowRight size={18} aria-hidden />}
              </button>
            ))}
          </div>
          <p id={hint} className={s.hint}>
            Wischen, tippen oder Pfeiltasten nutzen
          </p>
        </>
      )}
    </div>
  );
}
