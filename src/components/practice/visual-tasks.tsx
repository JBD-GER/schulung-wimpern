import { useState } from "react";
import { LashEye } from "@/components/studio/lash-eye";
import { ArrowRight, Check, X } from "lucide-react";
import s from "./practice.module.css";

type Input = { value: number[]; change: (answer: number[]) => void };

export function Match({
  value,
  change,
  terms,
  descriptions,
  wrongAt,
}: Input & {
  terms: string[];
  descriptions: string[];
  wrongAt: (i: number) => boolean;
}) {
  return (
    <div className={s.match}>
      <p>
        {value.length === terms.length
          ? "Alle Paare zugeordnet"
          : `Was passt zu „${terms[value.length]}“?`}
      </p>
      <div>
        {terms.map((term, i) => (
          <div
            key={term}
            data-active={i === value.length}
            data-wrong={wrongAt(i)}
          >
            <strong>{term}</strong>
            {wrongAt(i) ? (
              <X size={15} aria-label="Falsch zugeordnet" />
            ) : (
              <ArrowRight size={15} aria-hidden />
            )}
            <span>{descriptions[value[i]] ?? "…"}</span>
          </div>
        ))}
      </div>
      {value.length < terms.length && (
        <div className={s.options}>
          {descriptions.map(
            (item, i) =>
              !value.includes(i) && (
                <button
                  type="button"
                  key={item}
                  onClick={() => change([...value, i])}
                >
                  {item}
                </button>
              ),
          )}
        </div>
      )}
      <button
        className="min-h-11 text-sm font-bold text-navy underline underline-offset-4 disabled:opacity-40"
        type="button"
        disabled={!value.length}
        onClick={() => change(value.slice(0, -1))}
      >
        Letztes Paar lösen
      </button>
    </div>
  );
}

export function Gap({
  value,
  change,
  retryHintId,
}: Input & { retryHintId?: string }) {
  const [before, setBefore] = useState(false);
  const Marker = retryHintId ? X : Check;
  return (
    <div className={s.mapping}>
      <div className={s.switcher}>
        {["Erster Termin", "Heute"].map((item, i) => (
          <button
            type="button"
            key={item}
            aria-pressed={before === (i === 0)}
            onClick={() => setBefore(i === 0)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className={s.hunt}>
        <LashEye
          styleName="center"
          gap={!before}
          marker={false}
          label={
            before
              ? "Durchgehende Wimpernkontur"
              : "Kürzere Wimpern im äußeren Drittel, direkt vor der letzten Zone"
          }
        />
        <div>
          {[0, 1, 2, 3, 4].map((i) => (
            <button
              type="button"
              key={i}
              aria-label={`Zone ${i + 1}`}
              aria-pressed={value[0] === i}
              aria-describedby={value[0] === i ? retryHintId : undefined}
              onClick={() => {
                setBefore(false);
                change([i]);
              }}
            >
              <span>
                {value[0] === i ? <Marker size={16} aria-hidden /> : i + 1}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className={s.scale}>
        <span>Innen</span>
        <span>Außen</span>
      </div>
    </div>
  );
}
