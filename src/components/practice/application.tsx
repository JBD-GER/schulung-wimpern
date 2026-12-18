"use client";

import { Check, CircleCheck, CircleX, Undo2, X } from "lucide-react";
import { memo, useId, useRef, useState, type PointerEvent } from "react";
import { shakeMistake } from "./mistake-motion";
import s from "./application.module.css";

type Props = {
  value: number[];
  change: (next: number[]) => void;
};

// This is a sequence on a prepared training strip, not a timed glue protocol.
const prompts = [
  "Welche Pinzette trennt die Nachbarwimpern?",
  "Welche Wimper brauchst du für die 1:1-Technik?",
  "Was braucht die Extension, damit sie hält?",
  "Tippe auf „Schaft“ oder ziehe die Extension zum oberen Kreis.",
  "Die Extension hält. Wie gibst du sie frei?",
  "Was prüfst du vor der nächsten Wimper?",
  "Beide Nachbarn sind frei. Die Extension sitzt einzeln am Schaft.",
];

const controls = [
  { options: ["Greifpinzette", "Isolierpinzette"], correct: 1 },
  { options: ["Einzelwimper", "Fächer"], correct: 0 },
  { options: ["Direkt setzen", "Kleber aufnehmen"], correct: 1 },
  null,
  { options: ["Pinzetten lösen", "Mehr Kleber"], correct: 0 },
  { options: ["Nächste Wimper", "Trennung prüfen"], correct: 1 },
];

const tips = [
  "Trenne zuerst die Wimpern mit der Isolierpinzette.",
  "Ein Fächer besteht aus mehreren Fasern. Nimm eine Einzelwimper.",
  "Tauche zuerst die Basis in den Klebertropfen.",
  "Die Basis darf den Rand nicht berühren. Tippe auf „Schaft“.",
  "Die Extension hält schon. Löse beide Pinzetten.",
  "Prüfe zuerst, ob die Nachbarwimpern getrennt sind.",
];

// A static macro view of the prepared strip. The faded surrounding fibres
// pivot around their own roots, keeping the model still during isolation.
const Surroundings = memo(function Surroundings({
  isolated,
}: {
  isolated: boolean;
}) {
  return [-1, 1].map((side) => (
    <g key={side} transform={`translate(180 0) scale(${side} 1)`}>
      {Array.from({ length: 21 }, (_, i) => {
        const x = 33 + i * 7 + ((i * 3) % 7);
        const root = 190 + Math.round((x * x) / 3600);
        const height = 88 + ((i * 29 + side * 11 + 45) % 67);
        const bend = 5 + ((i * 17) % 19);
        const drift = ((i * 11) % 24) + x * 0.19;
        return (
          <path
            key={i}
            className={s.neighbor}
            style={{
              transformOrigin: `${x}px ${root}px`,
              transform: `rotate(${isolated ? 15 : 0}deg)`,
            }}
            d={`M${x} ${root}q${-bend} ${-height * 0.55} ${drift} ${-height}q${-drift - bend + 6} ${height * 0.45} ${-drift + 4} ${height}Z`}
            fill="#603a2e"
            opacity={0.1 + ((i * 3) % 7) * 0.035}
          />
        );
      })}
    </g>
  ));
});

type Point = { x: number; y: number };

function Model({
  step,
  armed,
  drag,
}: {
  step: number;
  armed: boolean;
  drag?: Point;
}) {
  const id = useId();
  const isolated = step >= 1 && step < 5;
  const attached = step >= 4;
  const checked = step === 6;
  const extension = "M-3.5 0Q-12 -75 16 -131Q-3 -69 3.5 0Z";
  const tint = `url(#${id}gold)`;
  const ink = `url(#${id}ink)`;
  return (
    <svg viewBox="0 0 360 252" aria-hidden="true" width="100%">
      <defs>
        <linearGradient id={id + "gold"} x1="0.03" x2="0.94" y1="0.45" y2="0">
          <stop stopColor="#956534" />
          <stop offset=".14" stopColor="#dcab6e" />
          <stop offset=".26" stopColor="#fbeac2" />
          <stop offset=".42" stopColor="#d0a063" />
          <stop offset=".7" stopColor="#98622c" />
          <stop offset=".9" stopColor="#f5d894" />
          <stop offset="1" stopColor="#bd8747" />
        </linearGradient>
        <linearGradient id={id + "ink"}>
          <stop stopColor="#1c1313" />
          <stop offset=".2" stopColor="#4a3435" />
          <stop offset=".32" stopColor="#241716" />
          <stop offset="1" stopColor="#151114" />
        </linearGradient>
        <linearGradient id={id + "pad"} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#b3694b" />
          <stop offset=".1" stopColor="#d99579" />
          <stop offset=".32" stopColor="#f5ceb2" />
          <stop offset=".75" stopColor="#f3c1a6" />
          <stop offset="1" stopColor="#efb494" />
        </linearGradient>
        <radialGradient id={id + "shadow"}>
          <stop stopColor="#702c1a" stopOpacity=".6" />
          <stop offset="1" stopColor="#672917" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + "glue"} cx=".37" cy=".35" r=".6">
          <stop stopColor="#696579" />
          <stop offset=".7" stopColor="#211d28" />
          <stop offset="1" stopColor="#0d0e18" />
        </radialGradient>
      </defs>
      <ellipse
        cx="176"
        cy="196"
        rx="280"
        ry="134"
        fill={`url(#${id}shadow)`}
        opacity=".55"
      />
      <Surroundings isolated={isolated} />
      <path d="M0 198Q180 179 360 198V253H0Z" fill={`url(#${id}pad)`} />
      <path
        d="M0 207Q180 186 360 207Q180 190 0 207"
        fill="#fff5ec"
        opacity=".8"
      />
      {[-1, 0, 1].map((side) => (
        <ellipse
          key={side}
          cx={180 + side * 120}
          cy={189 + Math.abs(side) * 4}
          rx="19"
          ry="5"
          fill={`url(#${id}shadow)`}
        />
      ))}
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${180 + side * 120} 193)`}>
          <g
            className={s.neighbor}
            style={{
              transform: `rotate(${side * (isolated ? 12 : checked ? 10 : 4)}deg)`,
            }}
          >
            <path d="M-4 0Q-15 -54 0 -105Q-7 -50 4 0Z" fill="#79402e" />
            <path d={extension} transform="translate(-3 -24)" fill={ink} />
          </g>
        </g>
      ))}
      <path d="M176 189Q165 124 181 85Q172 126 184 189Z" fill="#7b402c" />
      {isolated && !attached && (
        <path
          d="M176 162Q169 87 192 31"
          fill="none"
          stroke="#75522a"
          strokeWidth="2"
          strokeDasharray="4 5"
        />
      )}
      {/* Both tips stay either side of the central shaft until the bond holds. */}
      <g className={s.isolator} data-open={isolated} data-ready={armed}>
        <g fill={tint} stroke="#855b34" strokeWidth="1">
          <path d="M45 -23L64 -31L136 28Q145 36 145 52L149 158L135 96L126 53Z" />
          <path d="M72 -45L95 -57L211 16Q223 23 221 47L207 158L204 103L204 36Z" />
        </g>
        <path
          d="M97 0L135 34Q140 40 140 52L147 137M181 0L210 20Q220 29 217 50L208 131"
          stroke="#fff2ca"
          fill="none"
          strokeWidth="2"
        />
        <path
          d="M133 57L146 144M208 45V136"
          stroke="#9e7034"
          fill="none"
          strokeWidth="2"
        />
      </g>
      {(step === 2 || step === 3) && (
        <g className={s.tile} data-away={step === 3}>
          <rect width="360" height="252" fill="#f3e5d7" />
          <path d="M-50 157L273 67L410 152L410 252H-50Z" fill="#d9bfa4" />
          <path d="M-50 148L273 59L410 144L410 252H-50Z" fill="#fffcf9" />
          <path
            d="M-12 182Q60 170 81 177T156 159L217 148M340 128Q287 171 329 176L278 193T219 242"
            stroke="#f4e3d8"
            strokeWidth="2"
            fill="none"
          />
          <ellipse
            cx="178"
            cy="213"
            rx="88"
            ry="23"
            fill={`url(#${id}shadow)`}
            opacity=".45"
          />
          <path
            d="M120 210C125 156 225 156 232 210Q177 241 120 210"
            fill={`url(#${id}glue)`}
          />
          <ellipse
            cx="150"
            cy="190"
            rx="13"
            ry="5"
            transform="rotate(-22 150 190)"
            fill="#fff9f3"
            opacity=".84"
          />
          <circle cx="163" cy="192" r="2" fill="white" opacity=".7" />
        </g>
      )}
      {step >= 2 && (
        <g
          className={s.extension}
          data-stage={step}
          data-dragging={!!drag}
          style={
            drag
              ? { transform: `translate(${drag.x}px,${drag.y}px)` }
              : undefined
          }
        >
          <path d={extension} fill={ink} />
          {step === 3 && (
            <g className={s.bead}>
              <path
                d="M-1 -16L0 0"
                stroke="#332c42"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M-3 -13L-2 -3"
                stroke="#c3bbc9"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </g>
          )}
          <g className={s.grip} data-free={step >= 5}>
            <path
              d="M238 -223L252 -202L51 -59L-6 -55L-6 -62L40 -76Z M224 -236L236 -225L41 -80L-5 -64L-5 -71L31 -94Z"
              fill={tint}
              stroke="#7e5630"
              strokeWidth="1.2"
            />
            <path
              d="M-3 -69L40 -86L184 -198M-3 -59L48 -68L194 -175"
              stroke="#ffeec1"
              fill="none"
              strokeWidth="1.5"
            />
          </g>
        </g>
      )}
      {attached && (
        <path
          d="M189 162H198M194 162V189M189 189H198"
          stroke="#315d42"
          strokeWidth="2"
          fill="none"
        />
      )}
      {checked &&
        [-1, 1].map((side) => (
          <g key={side} className={s.check}>
            <circle cx={180 + side * 61} cy="115" r="15" fill="#2f6b4f" />
            <path
              d="M-7 0L-2 5L7 -5"
              transform={`translate(${180 + side * 61} 115)`}
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        ))}
    </svg>
  );
}

function ToolIcon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 48 30" width="44" aria-hidden="true" fill="currentColor">
      {name === "Isolierpinzette" && (
        <path d="M4 5Q2 4 4 2L22 7L45 22L20 12ZM4 5L19 13L41 29L15 18Z" />
      )}
      {name === "Greifpinzette" && (
        <path d="M5 3L24 5L39 13L45 26L35 17L20 11ZM5 3L17 12L33 18L41 27L30 22L13 16Z" />
      )}
      {(name === "Einzelwimper" ||
        name === "Fächer" ||
        name === "Nächste Wimper") &&
        (name === "Fächer" ? [-33, -17, 0, 17, 33] : [0]).map((angle) => (
          <path
            key={angle}
            d="M22 28Q18 14 29 1Q22 14 26 28Z"
            transform={`rotate(${angle} 24 28)`}
          />
        ))}
      {name.includes("Kleber") && (
        <path d="M24 1Q13 15 15 21A9 9 0 0 0 33 21Q35 15 24 1M19 18Q20 24 24 25" />
      )}
      {name === "Pinzetten lösen" && (
        <path d="M3 4L9 2L25 25ZM19 26L40 2L45 5Z" />
      )}
      {name === "Direkt setzen" && (
        <path d="M22 1H26V20L34 12L37 15L24 28L11 15L14 12L22 20Z" />
      )}
      {name === "Trennung prüfen" && (
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="21" cy="12" r="10" />
          <path d="M28 20L37 28" />
        </g>
      )}
    </svg>
  );
}

export function Application({ value, change }: Props) {
  const step = value.length;
  const tool = controls[step];
  const [drag, setDrag] = useState<Point>();
  const grip = useRef<{ id: number; start: Point; scale: number } | null>(null);
  const dragged = useRef(false);
  // Scope transient feedback to the current answer. An external reset passes
  // a fresh empty array even if the first lash hasn't been isolated yet.
  const [local, setLocal] = useState<{
    answer: number[];
    armed: boolean;
    mistake?: number | "outside";
    attempts?: number;
  }>();
  const armed = local?.answer === value && local.armed;
  const mistake = local?.answer === value ? local.mistake : undefined;
  const feedback =
    mistake === undefined
      ? undefined
      : armed
        ? "Hier sitzt schon eine Extension. Tippe auf Wimper 2 in der Mitte."
        : mistake === "outside"
          ? "Ziele auf den oberen Kreis oder tippe direkt auf „Schaft“."
          : tips[step];
  const statusId = useId();
  const correctIndex = armed ? 2 : (tool?.correct ?? 0);
  function mark(index: number) {
    if (!feedback) return undefined;
    if (index === correctIndex) return "hint";
    if (index === mistake) return "wrong";
    return undefined;
  }
  const status = useRef<HTMLParagraphElement>(null);

  function grab(event: PointerEvent<HTMLButtonElement>) {
    dragged.current = false;
    if (!event.isPrimary || event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const scale = 360 / rect.width;
    if ((event.clientX - rect.left) * scale < 215) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    grip.current = {
      id: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      scale,
    };
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    if (grip.current?.id !== event.pointerId) return;
    const { start, scale } = grip.current;
    const dx = (event.clientX - start.x) * scale;
    const dy = (event.clientY - start.y) * scale;
    if (Math.hypot(dx, dy) < 5 && !dragged.current) return;
    dragged.current = true;
    // Keep the illustrated adhesive off the training strip at all times.
    const point = {
      x: Math.min(295, Math.max(145, 249 + dx)),
      y: Math.min(172, Math.max(116, 155 + dy)),
    };
    // On small screens the fingertip often covers the tweezer tip. Accept
    // either a correctly aligned extension or a drop on the marked shaft.
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * scale;
    const y = (event.clientY - rect.top) * scale;
    const onTarget = Math.abs(x - 176) <= 38 && y >= 65 && y < 179;
    const aligned = Math.abs(point.x - 176) <= 30 && dy < 35 && point.y >= 125;
    setDrag(onTarget || aligned ? { x: 176, y: 162 } : point);
    return onTarget || aligned;
  }

  function release(event: PointerEvent<HTMLButtonElement>) {
    if (grip.current?.id !== event.pointerId) return;
    const aligned = move(event);
    grip.current = null;
    setDrag(undefined);
    if (aligned) proceed();
    else if (aligned === false) retry("outside", status.current);
  }

  function advance(next: number[]) {
    setLocal(undefined);
    change(next);
    status.current?.focus({ preventScroll: true });
  }
  function retry(target: number | "outside", control: HTMLElement | null) {
    setLocal((previous) => ({
      answer: value,
      armed,
      mistake: target,
      attempts: (previous?.attempts ?? 0) + 1,
    }));
    shakeMistake(control);
    const notice = status.current;
    if (notice && notice.getBoundingClientRect().top < 82) {
      notice.scrollIntoView?.({ block: "start", behavior: "instant" });
    }
  }

  function choose(index: number, control: HTMLButtonElement) {
    if (index === correctIndex) proceed();
    else retry(index, control.querySelector("span") ?? control);
  }

  function proceed() {
    if (step === 0 && !armed) {
      setLocal({ answer: value, armed: true });
      status.current?.focus({ preventScroll: true });
    } else {
      advance([...value, step + 1]);
    }
  }

  return (
    <div className={s.workbench}>
      <div className={s.top}>
        <span>Übungsmodell · {Math.min(step + 1, 6)} / 6</span>
        <button
          type="button"
          aria-label="Schritt zurück"
          disabled={!step && !armed}
          onClick={() => advance(value.slice(0, -1))}
        >
          <Undo2 size={17} aria-hidden="true" />
        </button>
      </div>
      <div className={s.progress} aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} data-done={i < step} />
        ))}
      </div>
      <p
        ref={status}
        id={statusId}
        role="status"
        aria-atomic="true"
        tabIndex={-1}
        className={s.status}
        data-error={!!feedback}
      >
        {feedback ? (
          <span key={local?.attempts} className={s.correction}>
            <strong>
              <CircleX size={16} aria-hidden /> Noch nicht ganz
            </strong>
            {feedback}
          </span>
        ) : step === 6 ? (
          <>
            <CircleCheck size={18} aria-hidden /> {prompts[step]}
          </>
        ) : armed ? (
          "Tippe auf die kurze, freie Wimper in der Mitte."
        ) : (
          prompts[step]
        )}
      </p>
      <div className={s.scene}>
        <Model step={step} armed={armed} drag={step === 3 ? drag : undefined} />
        {step >= 4 && (
          <span className={s.distance}>
            <span className="sr-only">Abstand zum Modellrand </span>
            ca. 1 mm
          </span>
        )}
        {armed && (
          <div className={s.targets}>
            {[1, 2, 3].map((n) => (
              <button
                type="button"
                key={n}
                aria-label={`Wimper ${n}, ${n === 2 ? "frei" : "mit Extension"}`}
                data-result={mark(n)}
                aria-describedby={feedback ? statusId : undefined}
                onClick={(event) => choose(n, event.currentTarget)}
              >
                <span>{n}</span>
              </button>
            ))}
          </div>
        )}
        {step === 3 && (
          <div className={s.place}>
            <button
              type="button"
              aria-label="Auf die Modellwimper setzen"
              data-result={mark(0)}
              aria-describedby={feedback ? statusId : undefined}
              onPointerDown={grab}
              onPointerMove={move}
              onPointerUp={release}
              onPointerCancel={() => {
                grip.current = null;
                setDrag(undefined);
              }}
              onClick={(event) => {
                // A pointer release may synthesize a click after a drag.
                if (event.detail && dragged.current) return;
                const { left, width } =
                  event.currentTarget.getBoundingClientRect();
                const nearShaft =
                  Math.abs(event.clientX - left - width * 0.49) <= width * 0.22;
                if (
                  !event.detail ||
                  event.target instanceof HTMLSpanElement ||
                  nearShaft
                ) {
                  proceed();
                } else retry("outside", status.current);
              }}
            >
              <span>Schaft</span>
              <i className={s.handle} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Auf den Modellrand setzen"
              data-result={mark(1)}
              aria-describedby={feedback ? statusId : undefined}
              onClick={(event) => choose(1, event.currentTarget)}
            >
              <span>Rand</span>
            </button>
          </div>
        )}
        {step === 6 && (
          <span className={s.done}>
            <Check size={16} />
            Einzeln gesetzt
          </span>
        )}
      </div>
      {!armed && tool && (
        <div className={s.tools}>
          {tool.options.map((name, i) => (
            <button
              type="button"
              key={name}
              data-result={mark(i)}
              aria-describedby={feedback ? statusId : undefined}
              onClick={(event) => choose(i, event.currentTarget)}
            >
              <ToolIcon name={name} />
              {mark(i) === "wrong" && (
                <X
                  className={s.cross}
                  size={16}
                  strokeWidth={2.5}
                  aria-hidden
                />
              )}
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
