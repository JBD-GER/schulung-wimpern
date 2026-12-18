"use client";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";

const photos = [
  {
    src: "/brand/wimpern-detail.webp",
    alt: "Illustrative Nahaufnahme eines Auges mit einzeln verlängerten Wimpern",
    label: "Die 1:1-Technik im Detail",
  },
  {
    src: "/brand/lea.png",
    alt: "Lea Kirfel mit Pinzette und Schulungsunterlagen in ihrem Studio",
    label: "Lea Kirfel in ihrem Studio",
  },
];

// No auto-rotation. The controls stay outside the subject of the photo.
export function CourseImpressions({
  portrait = false,
}: {
  portrait?: boolean;
}) {
  const [index, setIndex] = useState(portrait ? 1 : 0);
  const photo = photos[index];
  return (
    <figure
      className="relative isolate h-full min-h-0 overflow-hidden bg-[#dfc2a8] text-white"
      aria-label="Einblicke in die Schulung"
    >
      <Image
        key={photo.src}
        src={photo.src}
        alt={photo.alt}
        fill
        sizes="(min-width: 860px) 49vw, 100vw"
        className={
          index === 1
            ? "object-cover object-[50%_20%]"
            : "object-cover object-center"
        }
        preload={index === (portrait ? 1 : 0)}
        unoptimized={index === 0}
      />
      <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-linear-to-t from-[#1a100b]/80 via-[#211510]/45 to-transparent px-5 pt-14 pb-4 sm:px-8 sm:pb-7 lg:px-10">
        <span
          className="flex items-center gap-3 text-xs font-semibold tracking-[.01em] sm:text-sm"
          aria-live="polite"
        >
          <span className="hidden text-xs tracking-widest min-[480px]:inline">
            0{index + 1}
          </span>
          <span className="hidden h-px w-9 bg-white/70 min-[480px]:block" />
          {photo.label}
        </span>
        <span className="flex shrink-0 gap-2">
          {[ArrowLeft, ArrowRight].map((Icon, i) => (
            <button
              type="button"
              className="grid size-11 cursor-pointer place-items-center rounded-full border border-white/65 transition-colors hover:bg-white hover:text-navy"
              key={i}
              onClick={() =>
                setIndex(
                  (index + (i === 0 ? -1 : 1) + photos.length) % photos.length,
                )
              }
              aria-label={i === 0 ? "Vorheriges Bild" : "Nächstes Bild"}
            >
              <Icon size={18} aria-hidden />
            </button>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}
