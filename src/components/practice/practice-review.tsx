"use client";
import { ArrowLeft, ArrowRight, Eye } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { StudioDemo } from "@/components/studio/studio-demo";
import { Button } from "@/components/ui/button";
import type { Practice } from "@/data/practice";
import { PracticePlayer } from "./practice-player";

function scrollToPicker() {
  document
    .getElementById("auswahl")
    ?.scrollIntoView({ block: "start", behavior: "instant" });
}

export function PracticeReview({
  lessons,
  initialIndex,
}: {
  lessons: Practice[];
  initialIndex?: number;
}) {
  const [selected, setSelected] = useState(initialIndex ?? 0);
  const items = lessons.flatMap((practice, lesson) =>
    practice.tasks.map((task, index) => ({ practice, lesson, task, index })),
  );
  const current = items[selected];
  const count = items.length;
  useEffect(() => {
    if (initialIndex !== undefined) scrollToPicker();
  }, [initialIndex]);

  function jump(n: number) {
    const next = (n + count + 1) % (count + 1);
    setSelected(next);
    const url = new URL(window.location.href);
    url.searchParams.set("aufgabe", String(next + 1));
    url.hash = "auswahl";
    window.history.replaceState(null, "", url);
    requestAnimationFrame(scrollToPicker);
  }

  function selectLink(event: MouseEvent<HTMLAnchorElement>, index: number) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    jump(index);
    document
      .querySelector<HTMLSelectElement>("#auswahl select")
      ?.focus({ preventScroll: true });
  }
  return (
    <>
      <div className="my-6 flex flex-wrap items-end justify-between gap-3 sm:my-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            Aufgaben testen
          </h1>
          <p className="mt-2 text-sm text-muted">
            {count} Kursaufgaben und Mias Probelektion. Deine Auswahl verändert
            keinen Lernstand.
          </p>
        </div>
        <a
          className="flex items-center gap-2 text-sm font-bold text-navy underline decoration-gold underline-offset-4"
          href="/weiterbildung"
        >
          Zur Kursseite <ArrowRight size={15} />
        </a>
      </div>
      <div
        id="auswahl"
        className="-scroll-mt-20 mb-5 flex flex-wrap items-stretch gap-2"
      >
        <select
          className="min-h-12 min-w-0 flex-1 truncate rounded-xl border border-line bg-white px-2 text-sm font-bold text-navy sm:px-4"
          aria-label="Aufgabe auswählen"
          value={selected}
          onChange={(e) => jump(Number(e.target.value))}
        >
          {lessons.map((p, i) => (
            <optgroup key={p.title} label={`Lektion ${i + 1} · ${p.title}`}>
              {items.map(({ lesson, index, task }, n) =>
                i === lesson ? (
                  <option value={n} key={task.title}>
                    {lesson + 1}.{index + 1} · {task.title}
                  </option>
                ) : null,
              )}
            </optgroup>
          ))}
          <option value={count}>Probelektion · Mias Look</option>
        </select>
        <Button
          className="px-3"
          aria-label="Zurück"
          onClick={() => jump(selected - 1)}
        >
          <ArrowLeft size={17} />
        </Button>
        <Button
          className="px-3"
          aria-label="Weiter"
          onClick={() => jump(selected + 1)}
        >
          <ArrowRight size={17} />
        </Button>
      </div>
      {current ? (
        <div key={selected}>
          <PracticePlayer
            practice={current.practice}
            previewIndex={current.index}
            onAdvance={() => jump(selected + 1)}
          />
          <details className="mt-4 rounded-2xl border border-line bg-white px-4 text-sm">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-bold text-navy">
              <Eye size={16} /> Lösung anzeigen
            </summary>
            <p className="pb-3">
              {current.task.solution
                .map((n, index) => {
                  const task = current.task;
                  if ("options" in task) return task.options[n];
                  if (task.kind === "application")
                    return [
                      "Isolieren",
                      "Einzelwimper greifen",
                      "Kleber aufnehmen",
                      "Ansetzen",
                      "Pinzetten lösen",
                      "Trennung prüfen",
                    ][n - 1];
                  if (task.kind === "chat")
                    return task.messages[index].replies[n].text;
                  if (task.kind === "gap") return "Zone " + (n + 1);
                  if (task.kind === "match") return task.descriptions[n];
                  if (task.kind === "sort") return task.bins[n];
                  if (task.kind === "isolate") return "Wimper " + (n + 1);
                  if (task.kind === "angle") return n + "°";
                  if (task.kind === "climate")
                    return n + (n === task.solution[0] ? " °C" : " %");
                  return n;
                })
                .join(current.task.kind === "select" ? " · " : " → ")}
            </p>
            <p className="pb-4 text-muted">{current.task.lesson}</p>
          </details>
        </div>
      ) : (
        <StudioDemo />
      )}
      <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {lessons.map((practice, i) => (
          <div
            key={practice.title}
            className="rounded-2xl border border-line p-4 text-sm"
          >
            <h2 className="mb-2 font-bold text-navy">
              {i + 1} · {practice.title}
            </h2>
            {items.map(({ lesson, task }, n) =>
              lesson === i ? (
                <a
                  href={`?aufgabe=${n + 1}#auswahl`}
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-muted hover:bg-white aria-[current=step]:bg-navy aria-[current=step]:text-white"
                  aria-current={n === selected ? "step" : undefined}
                  key={n}
                  onClick={(event) => selectLink(event, n)}
                >
                  <span className="text-xs font-bold tabular-nums">
                    {String(n + 1).padStart(2, "0")}
                  </span>
                  {task.title}
                </a>
              ) : null,
            )}
          </div>
        ))}
        <a
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-navy bg-white text-sm font-bold text-navy hover:bg-ivory aria-[current=step]:bg-navy aria-[current=step]:text-white"
          aria-current={selected === count ? "step" : undefined}
          href={`?aufgabe=${count + 1}#auswahl`}
          onClick={(event) => selectLink(event, count)}
        >
          Mias Probelektion <ArrowRight size={16} />
        </a>
      </div>
    </>
  );
}
