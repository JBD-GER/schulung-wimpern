"use client";
import { useRef, useState } from "react";
import { Check, Maximize2, X } from "lucide-react";
import Image from "next/image";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "./section-heading";

const views = [
  {
    label: "Lernstand",
    title: "Dein nächster Schritt",
    desktop: "dashboard-desktop",
    mobile: "dashboard-mobile",
    alt: "Übersicht mit nächster Lektion und Fortschritt bei Videos, Übungen und Tests",
    description:
      "Beim Öffnen siehst du sofort, wo du aufgehört hast. Du kannst im Video zurückspulen und jeden Handgriff in Ruhe noch einmal ansehen.",
  },
  {
    label: "Praxis",
    title: "Aus dem Video ins Studio",
    desktop: "practice",
    mobile: "practice-mobile",
    alt: "Mapping-Aufgabe mit einer Illustration des Auges und fünf verstellbaren Längenzonen",
    description:
      "Hier plant eine Teilnehmerin, welche Wimpernlängen Noras Blick öffnen. Nach jeder Aufgabe bekommst du eine Rückmeldung und kannst es erneut versuchen.",
  },
  {
    label: "Abschluss",
    title: "Alle sieben Lektionen geschafft",
    desktop: "dashboard-completed",
    mobile: "completed-mobile",
    alt: "Abgeschlossener Lernpfad mit Freigabe für das persönliche Zertifikat",
    description:
      "Vier richtige Antworten im Wissenstest schalten die nächste Lektion frei. Nach dem letzten Test prüfst du deinen Namen für das Zertifikat. Deine Videos bleiben abrufbar.",
  },
];

function Screenshot({
  view,
  large = false,
}: {
  view: (typeof views)[number];
  large?: boolean;
}) {
  // Serve the phone capture on small screens so that labels remain readable.
  return (
    <picture>
      <source
        media="(max-width: 639px)"
        srcSet={`/brand/dashboard/${view.mobile}.png`}
        width={780}
        height={1688}
      />
      <Image
        src={`/brand/dashboard/${view.desktop}.png`}
        width={1440}
        height={960}
        alt={view.alt}
        unoptimized
        className={
          large
            ? "block w-full"
            : "block w-full rounded-[1.4rem] sm:rounded-[.55rem]"
        }
      />
    </picture>
  );
}

export function DashboardTour() {
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const view = views[active];
  const choices = (
    <div
      role="group"
      aria-label="Dashboard-Ausschnitt wählen"
      className="flex flex-wrap gap-2"
    >
      {views.map(({ label }, i) => (
        <button
          key={label}
          type="button"
          onClick={() => setActive(i)}
          aria-pressed={i === active}
          className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#cbc3b8] bg-transparent px-3 text-xs font-bold text-navy transition-colors hover:border-navy aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white min-[410px]:px-4 sm:text-sm"
        >
          {i === active ? (
            <Check className="hidden min-[380px]:block" size={14} aria-hidden />
          ) : null}
          {label}
        </button>
      ))}
    </div>
  );
  return (
    <section
      id="lernplattform"
      aria-label="Einblick ins Dashboard"
      className="bg-[#f3ede5] py-14 sm:py-20 lg:py-24"
    >
      <Container className="grid min-w-0 max-w-[1360px] gap-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:gap-14">
        <div>
          <SectionHeading
            eyebrow="Einblick ins Dashboard"
            title="Dein Kurs, überall dabei"
          />
          <div className="mt-6">{choices}</div>
          <div
            aria-live="polite"
            className="mt-6 max-w-lg border-t border-[#d6cbbd] pt-5"
          >
            <h3 className="font-serif text-xl font-semibold text-navy">
              {view.title}
            </h3>
            <p className="mt-2 leading-7 text-[#525b65]">{view.description}</p>
          </div>
        </div>
        <figure className="min-w-0 text-center">
          <button
            type="button"
            aria-label="Dashboard vergrößern"
            onClick={() => dialog.current?.showModal()}
            className="mx-auto block w-full max-w-[18rem] cursor-zoom-in rounded-[1.7rem] border border-navy bg-navy p-1 shadow-[0_20px_40px_-20px_#37210970] sm:max-w-none sm:rounded-2xl sm:p-[7px]"
          >
            <Screenshot view={view} />
          </button>
          <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-4 text-xs text-[#545861]">
            Ansicht mit Beispieldaten
            <button
              type="button"
              onClick={() => dialog.current?.showModal()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-bold text-navy underline decoration-gold underline-offset-4"
            >
              <Maximize2 size={14} aria-hidden />
              Vergrößern
            </button>
          </figcaption>
        </figure>
      </Container>
      <dialog
        ref={dialog}
        aria-label="Ansicht des Lernbereichs"
        className="m-auto max-h-[95dvh] w-[96vw] max-w-[min(1440px,127dvh)] overflow-y-auto rounded-xl bg-ivory shadow-lg backdrop:bg-navy/85 max-sm:max-w-[26rem]"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-3 py-2">
          <span className="text-sm font-bold text-navy">
            Dashboard · {view.label}
          </span>
          <button
            aria-label="Ansicht schließen"
            className="grid size-11 cursor-pointer place-items-center rounded-full bg-navy text-white"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        <div>
          <Screenshot view={view} large />
        </div>
      </dialog>
    </section>
  );
}
