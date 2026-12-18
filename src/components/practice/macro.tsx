import { useId } from "react";
import s from "./practice.module.css";

// Every fibre is rooted on the same quadratic curve, even during isolation.
// All positions use the model's SVG units, independent of screen size.
function root(x: number) {
  return 183 + 15 * ((x - 180) / 180) ** 2;
}

function Strip({
  id,
  focus,
  clearCenter,
}: {
  id: string;
  focus?: number;
  clearCenter?: boolean;
}) {
  return (
    <>
      <defs>
        <linearGradient id={id + "skin"} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#b87151" />
          <stop offset=".2" stopColor="#efb598" />
          <stop offset=".6" stopColor="#f7cfb6" />
          <stop offset="1" stopColor="#f2bc9e" />
        </linearGradient>
        <linearGradient id={id + "metal"} x1="0" x2="1">
          <stop stopColor="#95633b" />
          <stop offset=".25" stopColor="#ebbf76" />
          <stop offset=".5" stopColor="#fff4d7" />
          <stop offset=".78" stopColor="#ce9651" />
          <stop offset="1" stopColor="#a27538" />
        </linearGradient>
        <radialGradient id={id + "shade"}>
          <stop stopColor="#7e3727" stopOpacity=".36" />
          <stop offset="1" stopColor="#743326" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="180" cy="177" rx="243" ry="113" fill={`url(#${id}shade)`} />
      {Array.from({ length: 54 }, (_, i) => {
        const x = 2 + i * 6.7;
        if (clearCenter && Math.abs(x - 180) < 58) return null;
        const length = 67 + ((i * 29) % 65);
        const bend = (x - 180) * 0.15 + ((i * 11) % 23) - 11;
        const angle =
          focus === undefined
            ? 0
            : Math.sign(x - focus) * Math.max(0, 20 - Math.abs(x - focus) / 3);
        return (
          <g key={i} transform={`translate(${x} ${root(x)})`}>
            <path
              className={s.rooted}
              style={{ transform: `rotate(${angle}deg)` }}
              d={`M-2 2Q-10 -52 ${bend} ${-length}Q-4 -46 2 2Z`}
              opacity={0.09 + ((i * 13) % 14) / 100}
              fill="#6c3e32"
            />
          </g>
        );
      })}
      <path d="M0 198 Q180 168 360 198V226H0Z" fill={`url(#${id}skin)`} />
      <path d="M0 205 Q180 175 360 205 Q180 179 0 205" fill="#ffead5" />
    </>
  );
}

export function Isolation({
  occupied,
  selection,
  retryHintId,
  select,
}: {
  occupied: number[];
  selection?: number;
  retryHintId?: string;
  select: (i: number) => void;
}) {
  const id = useId();
  const positions = [36, 108, 180, 252, 324];
  const focus = selection == null ? undefined : positions[selection];
  return (
    <div className={s.isolation}>
      <div className={s.lashRow}>
        <svg viewBox="0 0 360 222" aria-hidden="true">
          <Strip id={id} focus={focus} />
          {positions.map((x, i) => {
            const bend =
              focus !== undefined && Math.abs(focus - x) === 72
                ? Math.sign(x - focus) * 10
                : 0;
            return (
              <g key={x} transform={`translate(${x} ${root(x)})`}>
                <ellipse rx="15" ry="5" fill={`url(#${id}shade)`} />
                <g
                  className={s.rooted}
                  style={{ transform: `rotate(${bend + (i - 2) * 2}deg)` }}
                >
                  <path
                    d="M-4 1 C-9 -32 -12 -81 4 -104 Q-5 -62 4 1Z"
                    fill="#7e4833"
                  />
                  {occupied.includes(i) && (
                    <path
                      d="M-6 -15 Q-16 -96 15 -166 Q-6 -90 2 -15Z"
                      fill="#201517"
                    />
                  )}
                </g>
              </g>
            );
          })}
          {focus !== undefined && (
            <g
              transform={`translate(${focus} ${root(focus) - 16})`}
              fill={`url(#${id}metal)`}
              stroke="#835831"
              strokeWidth="1"
            >
              <path d="M-26 0 L-37 -165 L-37 -201 H-18 L-23 -1Z M21 0 L19 -201 H38 L26 -4Z" />
            </g>
          )}
        </svg>
        <div>
          {positions.map((x, i) => (
            <button
              type="button"
              key={x}
              aria-pressed={i === selection}
              aria-describedby={i === selection ? retryHintId : undefined}
              aria-label={`Wimper ${i + 1}, ${occupied.includes(i) ? "mit Extension" : "frei"}`}
              onClick={() => select(i)}
            >
              <span>{i + 1}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={s.legend}>
        <span>Kurze Naturwimper</span>
        <span>Mit Extension</span>
      </div>
    </div>
  );
}

export function Direction({
  angle,
  target,
}: {
  angle: number;
  target: number;
}) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 360 222"
      className={s.direction}
      role="img"
      aria-label={`Ausrichtung ${angle} Grad, Ziel ${target} Grad`}
    >
      <Strip id={id} clearCenter />
      <path
        d="M70 69 A147 147 0 0 1 290 69"
        stroke="#ad805c"
        strokeOpacity=".36"
        fill="none"
      />
      {Array.from({ length: 17 }, (_, index) => (
        <path
          key={index}
          transform={`rotate(${(index - 8) * 5} 180 166)`}
          stroke="#96614f"
          opacity=".65"
          d={`M180 19v${index % 2 === 0 ? 9 : 5}`}
        />
      ))}
      {[-1, 1].map((side) =>
        [80, 114, 148].map((x, i) => (
          <g
            key={side * x}
            transform={`translate(${180 + x * side} ${root(180 + x * side)}) scale(${side} 1)`}
          >
            <path
              d={`M-3 1 q0 -57 28 ${-102 + i * 8} q-18 50 -21 ${103 - i * 8}Z`}
              opacity=".55"
              fill="#4a2d28"
            />
          </g>
        )),
      )}
      <g transform={`rotate(${target} 180 166)`}>
        <path d="M176 166 Q173 110 180 62 Q181 110 184 166Z" fill="#67382a" />
        <path
          d="M180 166V32"
          stroke="#3a2729"
          strokeDasharray="4 5"
          strokeWidth="2"
        />
        <circle
          cx="180"
          cy="32"
          r="7"
          fill="none"
          stroke="#3a2729"
          strokeWidth="2"
        />
      </g>
      <path
        d={`M176 184 L${176 + Math.sin((target * Math.PI) / 180) * 5} 161 H${184 + Math.sin((target * Math.PI) / 180) * 5} L184 184Z`}
        fill="#67382a"
      />
      <g className={s.moving} style={{ transform: `rotate(${angle}deg)` }}>
        <path
          d="M177 166 Q172 81 180 32 Q181 81 184 166Z"
          fill={`url(#${id}metal)`}
          stroke="#805012"
        />
        <circle cx="180" cy="32" r="3" fill="#8d561a" />
      </g>
    </svg>
  );
}
