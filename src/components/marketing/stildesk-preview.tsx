"use client";

import {
  CalendarDays,
  ChevronRight,
  Globe,
  Mail,
  ReceiptText,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";

const views = [
  {
    label: "Website",
    icon: Globe,
    alt: "Die Studioseite von Atelier Lina mit einer Terminanfrage für eine Wimpernbehandlung",
    action: "Neue Anfrage ansehen",
  },
  {
    label: "Anfrage",
    icon: Mail,
    alt: "Anna Peters fragt nach einem Termin für ein Refill am Dienstag.",
    action: "Termin im Kalender ansehen",
  },
  {
    label: "Termin",
    icon: CalendarDays,
    alt: "Annas Refill steht am Dienstag von 14 bis 15 Uhr für 65 Euro im Kalender.",
    action: "Musterrechnung ansehen",
  },
  {
    label: "Rechnung",
    icon: ReceiptText,
    alt: "Musterrechnung für Annas Refill mit Leistung, Aktionsrabatt und Gesamtbetrag",
    action: "Zurück zur Studioseite",
  },
];

export function StilDeskPreview() {
  const [active, setActive] = useState(0);
  const view = views[active];

  return (
    <div
      role="group"
      aria-label="StilDesk-Vorschau"
      className="mx-auto w-full max-w-[38rem] min-w-0"
    >
      <div className="rounded-2xl border border-[#dfd6de] bg-white shadow-[0_16px_50px_-14px_#633f6140]">
        <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4">
          <Image
            src="/brand/stildesk/logo.svg"
            alt="StilDesk"
            width={129}
            height={30}
            className="w-24 sm:w-32"
          />
          <span className="text-[.68rem] font-semibold tracking-wide text-muted sm:text-xs">
            Beispielstudio
          </span>
        </div>
        <button
          type="button"
          className="relative block w-full cursor-pointer rounded-b-2xl border-t border-line"
          onClick={() => setActive((active + 1) % views.length)}
          aria-label={view.action}
          aria-describedby="stildesk-bild"
        >
          <Image
            id="stildesk-bild"
            src={`/brand/stildesk/${view.label.toLowerCase()}.webp`}
            width={1204}
            height={696}
            unoptimized
            alt={view.alt}
            className="block w-full rounded-b-2xl"
          />
          {active === 0 && (
            <span
              className="absolute -right-2 -bottom-4 flex items-center gap-2 rounded-xl border border-line bg-white p-2 text-left shadow-card sm:-right-4 sm:gap-3 sm:p-3"
              aria-hidden
            >
              <span className="grid size-8 place-items-center rounded-full bg-[#f0e8ef] text-[#633f61] sm:size-10">
                <Mail className="size-4 sm:size-5" />
              </span>
              <span className="text-xs font-bold text-navy sm:text-sm">
                Neue Anfrage
                <span className="mt-0.5 block text-[.68rem] font-medium text-muted sm:text-xs">
                  Anna Peters · Refill
                </span>
              </span>
              <ChevronRight className="size-4 text-muted" />
            </span>
          )}
        </button>
      </div>
      <div className="mx-auto mt-9 flex w-fit max-w-full rounded-2xl border border-[#dfd6de] bg-white p-1 min-[490px]:rounded-full">
        {views.map(({ label, icon: Icon }, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={index === active}
            onClick={() => setActive(index)}
            className="flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[.66rem] font-bold text-navy transition-colors hover:bg-[#f0e8ef] aria-pressed:bg-[#633f61] aria-pressed:text-white min-[375px]:px-3 min-[375px]:text-xs min-[490px]:flex-row min-[490px]:gap-1.5 min-[490px]:rounded-full xl:px-4 xl:text-sm"
          >
            <Icon size={16} aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
