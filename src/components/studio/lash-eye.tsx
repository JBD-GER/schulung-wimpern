"use client";

import { memo, useId } from "react";
import styles from "./lash-eye.module.css";

export const LASH_MAPS = {
  natural: [0.25, 0.33, 0.41, 0.39, 0.3],
  outer: [0.36, 0.51, 0.69, 1.14, 0.91],
  center: [0.46, 0.75, 1.14, 0.75, 0.46],
  even: [0.4, 0.56, 0.63, 0.63, 0.54],
  soft: [0.33, 0.58, 0.84, 0.58, 0.33],
  bold: [0.55, 0.93, 1.31, 0.93, 0.55],
} as const;

export type LashStyle = keyof typeof LASH_MAPS;

export const LOOK_NAMES: Record<LashStyle, string> = {
  natural: "Naturwimpern",
  outer: "Betonung außen",
  center: "Offener Blick",
  even: "Gleichmäßiger Verlauf",
  soft: "Dezenter Blick",
  bold: "Kräftige Betonung",
};

type EyeProps = {
  styleName: LashStyle;
  /** Five relative lengths from the inner to the outer corner. */
  lengths?: readonly number[];
  /** A gap in the outer third, optionally interpolated between 0 and 1. */
  gap?: boolean | number;
  /** Hide the solution while the learner searches for the gap. */
  marker?: boolean;
  className?: string;
  label?: string;
};

const shape =
  "M65 199C160 97 305 58 475 166C393 205 335 256 179 231Q110 210 65 199Z";

function bezier(t: number, a: number, b: number, c: number, d: number) {
  const u = 1 - t;
  return u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d;
}

// Fixed seed, so each hair keeps the same root and angle across looks and SSR.
function createLashes() {
  let seed = 599;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const lower = Array.from({ length: 60 }, (_, i) => {
    const t = ((i + random()) / 60) * 0.93;
    const x = bezier(t, 475, 393, 335, 179);
    const y = bezier(t, 166, 205, 256, 231);
    const dx = (0.75 - t) * 30 + random() * 10 - 4;
    const dy = 6 + random() * 14;
    return `M${point(x, y)}q${point(dx * 0.28, dy * 0.8)} ${point(dx, dy)}q${point(-dx * 0.73, -dy * 0.24)} ${point(-dx - 1.6, -dy)}Z`;
  }).join("");

  const upper = Array.from({ length: 144 }, (_, i) => {
    const t = 0.045 + ((i + random()) / 144) * 0.946;
    const x = bezier(t, 65, 160, 305, 475);
    const y = bezier(t, 199, 97, 58, 166) + random();
    const zone = Math.max(0, Math.min(3.999, (t - 0.1) * 5));
    const angle = 1.77 * (t - 0.49) + random() * 0.32 - 0.15;
    return {
      root: point(x, y),
      zone: Math.floor(zone),
      mix: zone % 1,
      inGap: t > 0.665 && t < 0.777,
      scale: (0.69 + random() * 0.36) * Math.min(1, 0.32 + 4 * t),
      dx: Math.sin(angle),
      dy: -Math.cos(angle),
      width: 0.58 + random() * 0.66,
      bend: 4 + random() * 12,
    };
  });

  // Group by opacity. This also keeps the SVG path command sequences stable
  // so browsers can animate a new mapping without replacing hundreds of nodes.
  return {
    lower,
    layers: [0.65, 0.83, 0.98].map((opacity, layer) => ({
      opacity,
      hairs: upper.filter((_, i) => i % 3 === layer),
    })),
  };
}

function point(x: number, y: number) {
  return `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
}

const { lower, layers } = createLashes();

function upperPath(
  hairs: (typeof layers)[number]["hairs"],
  lengths: readonly number[],
  gap: number,
) {
  return hairs
    .map((hair) => {
      const { zone, mix } = hair;
      const ratio = lengths[zone] * (1 - mix) + lengths[zone + 1] * mix;
      const missing = hair.inGap ? gap : 0;
      const len = (16 + ratio * 62) * hair.scale * (1 - 0.79 * missing);
      const x = len * hair.dx;
      const y = len * hair.dy;
      const width =
        hair.width * Math.min(2.6, 0.72 + ratio * 2.2) * (1 - 0.5 * missing);
      const bend = Math.min(len * 0.3, hair.bend);
      return `M${hair.root}q${point(x * 0.32 - bend, y * 0.6)} ${point(x, y)}q${point(-x * 0.68 - bend + width * 1.1, -y * 0.4)} ${point(-x + width, -y)}Z`;
    })
    .join("");
}

const EyeBase = memo(function EyeBase({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={id + "white"} cx=".49" cy=".7" r=".61">
          <stop stopColor="#fffdfa" />
          <stop offset=".68" stopColor="#f8efea" />
          <stop offset="1" stopColor="#d7bbad" />
        </radialGradient>
        <radialGradient id={id + "iris"} cx=".5" cy=".57" r=".54">
          <stop stopColor="#181610" />
          <stop offset=".35" stopColor="#876040" />
          <stop offset=".47" stopColor="#c39752" />
          <stop offset=".6" stopColor="#9b8758" />
          <stop offset=".79" stopColor="#6d654a" />
          <stop offset=".94" stopColor="#312c25" />
          <stop offset="1" stopColor="#211c18" />
        </radialGradient>
        <linearGradient id={id + "shadow"} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#21141d" stopOpacity=".85" />
          <stop offset=".47" stopColor="#27181a" stopOpacity=".09" />
          <stop offset="1" stopColor="#27181a" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id + "rouge"}>
          <stop stopColor="#b8745d" stopOpacity=".56" />
          <stop offset="1" stopColor="#c4755b" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id + "crop"}>
          <path d={shape} />
        </clipPath>
        <g id={id + "fibres"} strokeWidth="1.1" fill="none">
          <path
            stroke="#271e19"
            opacity=".36"
            d="M0 -34Q-3 -52 0 -76M3 -43L2 -68M6 -33L7 -73M8 -42L12 -78M11 -34L17 -68M13 -39L22 -73M7 -33L15 -65"
          />
          <path
            stroke="#edcd93"
            opacity=".54"
            d="M1 -40L1 -63M4 -34L4 -57M7 -43L10 -71M9 -31L15 -63M12 -32L20 -64M14 -35L23 -63"
          />
        </g>
      </defs>
      <ellipse cx="273" cy="147" rx="265" ry="138" fill={`url(#${id}rouge)`} />
      <ellipse
        cx="276"
        cy="117"
        rx="219"
        ry="72"
        fill={`url(#${id}rouge)`}
        opacity=".55"
      />
      <path
        d="M75 164Q245 -26 475 140Q247 -16 75 164"
        fill="#995947"
        opacity=".46"
      />
      <path
        d="M138 234Q267 314 420 213Q273 307 138 234"
        fill="#c0806a"
        opacity=".55"
      />
      <path
        d={shape}
        fill={`url(#${id}white)`}
        stroke="#af7466"
        strokeWidth="2"
      />
      <g clipPath={`url(#${id}crop)`}>
        <circle cx="266" cy="163" r="79" fill={`url(#${id}iris)`} />
        <g transform="translate(266 163)">
          {Array.from({ length: 20 }, (_, i) => (
            <use
              key={i}
              href={`#${id}fibres`}
              transform={`rotate(${i * 18}) scale(${i % 3 === 0 ? 0.95 : 1})`}
            />
          ))}
        </g>
        <circle
          cx="266"
          cy="163"
          r="34"
          fill="#181513"
          stroke="#382719"
          strokeWidth="2"
        />
        <path d={shape} fill={`url(#${id}shadow)`} />
        <path d="M64 202Q113 184 121 213L72 221Z" fill="#dda395" />
        <ellipse
          cx="237"
          cy="136"
          rx="16"
          ry="13"
          fill="#fffcf6"
          opacity=".88"
        />
        <circle cx="256" cy="145" r="4" fill="white" opacity=".82" />
        <path
          d="M307 211Q329 192 329 175Q333 199 307 211"
          fill="#fffbed"
          opacity=".56"
        />
      </g>
      <path
        d="M65 199C160 97 305 58 475 166C303 70 160 105 65 199"
        fill="#36201d"
      />
      <path
        d="M123 215Q253 267 368 220Q250 272 123 215"
        fill="#fff9f0"
        opacity=".55"
      />
      <path d={lower} fill="#54312b" opacity=".59" />
    </>
  );
});

export function LashEye({
  styleName,
  lengths = LASH_MAPS[styleName],
  gap = false,
  marker = true,
  className,
  label,
}: EyeProps) {
  const id = useId();
  return (
    <svg
      className={className}
      width="100%"
      viewBox="0 0 540 290"
      role="img"
      aria-label={
        label ??
        `Auge mit Wimpern – ${LOOK_NAMES[styleName]}${gap && marker ? " mit kleiner Lücke im äußeren Drittel" : ""}`
      }
    >
      <g transform="translate(0 6)">
        <EyeBase id={id} />
        {layers.map(({ hairs, opacity }) => (
          <path
            key={opacity}
            className={styles.lash}
            d={upperPath(hairs, lengths, Number(gap))}
            fill="#241715"
            opacity={opacity}
          />
        ))}
        {gap && marker ? (
          <g transform="translate(346 80)" fill="none" opacity={Number(gap)}>
            <circle r="37" stroke="#fff9f3" strokeWidth="3" />
            <circle
              r="40"
              stroke="#704530"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          </g>
        ) : null}
      </g>
    </svg>
  );
}
