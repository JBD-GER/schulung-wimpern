import type { CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Award,
  BookOpen,
  Download,
  FileText,
  Headphones,
  Play,
  CirclePlay,
  MousePointer2,
  ListChecks,
  LockKeyhole,
  Check,
  ChevronRight,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { WelcomePasswordLink } from "@/components/auth/password-link";
import { lessonStep } from "@/components/course/lesson-step";
import { requireUser } from "@/lib/server/auth";
import styles from "@/components/dashboard/learner.module.css";
function certificateStatusMessage(status: string | null) {
  switch (status) {
    case "evidence_pending":
      return "Deine Lektionen sind abgeschlossen. Im Zertifikatsbereich siehst du, wie du deinen bisherigen Abschluss prüfen lassen kannst.";
    case "legacy_pending":
      return "Dein übernommener Zertifikatsverweis wird im Adminbereich anhand der Quelldaten geprüft.";
    case "legacy_verified":
      return "Dein historischer Nachweis wurde bestätigt. Zuordnung oder kontrollierte Neuausstellung stehen noch aus.";
    case "legacy_rejected":
      return "Der historische Zertifikatsverweis konnte nicht bestätigt werden. Bitte wende dich bei Rückfragen an den Support.";
    case "legacy_resolved":
      return "Die Prüfung deines historischen Zertifikatsverweises ist abgeschlossen; die Bereitstellung wird aktualisiert.";
    case "failed":
      return "Die Zertifikatserstellung konnte nicht abgeschlossen werden. Im Zertifikatsbereich kannst du den Status erneut prüfen.";
    case "revoked":
      return "Das bisherige Zertifikat ist widerrufen und kann nicht heruntergeladen werden. Details findest du im Zertifikatsbereich.";
    case "archived":
      return "Für diesen Kurs besteht bereits ein archivierter Zertifikatsverlauf. Details und mögliche Korrekturen werden ausschließlich über den Support geklärt.";
    case "generating":
      return "Dein Zertifikat wird gerade sicher erstellt.";
    case "replacing":
      return "Die kontrollierte Neuausstellung deines Zertifikats wird gerade abgeschlossen.";
    case "valid":
      return "Das Zertifikat ist gültig; die PDF-Datei wird vor dem Download noch sicher geprüft.";
    default:
      return "Dein Abschluss ist gespeichert. Prüfe im Zertifikatsbereich deinen vollständigen Namen und bestätige die einmalige Ausstellung.";
  }
}
import { loadDashboard } from "@/components/dashboard/data";
import {
  AdminPreviewNotice,
  DataNotice,
  PageIntro,
} from "@/components/dashboard/ui";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ willkommen?: string | string[] }>;
}) {
  const data = await loadDashboard();
  const started =
    data.completedCount > 0 ||
    data.lessons.some((lesson) => lesson.status === "in_progress");
  const current = data.currentLesson;
  const step = current ? lessonStep(current) : null;
  const firstNameSuffix = data.firstName ? `, ${data.firstName}` : "";

  if (!data.hasAccess) {
    return (
      <div className="mx-auto max-w-5xl">
        <PageIntro
          eyebrow="Teilnehmerbereich"
          title={`Willkommen${firstNameSuffix}`}
          description={
            data.loadFailed
              ? "Dein Konto ist angemeldet. Die Zugangsprüfung ist aktuell technisch nicht verfügbar."
              : "Dein Konto ist angemeldet. Ein aktiver Schulungszugang konnte aktuell jedoch nicht bestätigt werden."
          }
        />
        <div className="mt-9 rounded-2xl border border-line bg-white p-6 shadow-card sm:p-8">
          <DataNotice>
            {data.loadFailed
              ? "Es wird vorsichtshalber kein Zugriff angezeigt, bis deine Berechtigung wieder sicher geprüft werden kann. Bitte versuche es in einem Moment erneut."
              : "Wenn du gerade bezahlt hast, kann eine verzögerte Zahlungsart noch in Bearbeitung sein. Der Zugang wird erst nach bestätigtem Zahlungseingang freigeschaltet."}
          </DataNotice>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/kontakt"
              className={buttonStyles({ variant: "primary" })}
            >
              Support kontaktieren
            </Link>
            <Link href="/" className={buttonStyles({ variant: "secondary" })}>
              Zur Startseite
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const welcomeEmail =
    !data.adminPreview && (await searchParams).willkommen === "1"
      ? (await requireUser()).email
      : null;

  return (
    <div className="mx-auto max-w-6xl">
      <header>
        <p className={styles.eyebrow}>Wimpernverlängerung · 1:1-Technik</p>
        <h1 className="mt-2 font-serif text-[clamp(1.7rem,3.8vw,2.85rem)] leading-tight font-semibold tracking-[-.035em] text-navy">
          {started ? "Willkommen zurück" : "Willkommen"}
          {firstNameSuffix}
        </h1>
      </header>

      {welcomeEmail && <WelcomePasswordLink email={welcomeEmail} />}

      {data.adminPreview ? (
        <div className="mt-8">
          <AdminPreviewNotice />
        </div>
      ) : null}

      {data.loadFailed ? (
        <DataNotice>
          Dein aktueller Lernstand konnte gerade nicht geladen werden. Bitte
          aktualisiere die Seite in einem Moment erneut.
        </DataNotice>
      ) : null}

      {data.courseCompleted ? (
        <section className="relative mt-9 overflow-hidden rounded-2xl bg-navy px-6 py-7 text-white shadow-[0_18px_45px_rgba(29,39,51,.2)] sm:px-8 sm:py-8">
          <div
            className="absolute -top-20 -right-16 size-56 rounded-full border border-gold/25"
            aria-hidden="true"
          />
          <div
            className="absolute -top-8 -right-3 size-32 rounded-full border border-gold/15"
            aria-hidden="true"
          />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border border-gold/50 bg-white/5">
                <Award aria-hidden="true" className="size-6 text-[#dfc79f]" />
              </span>
              <div>
                <p className="text-xs font-bold tracking-[0.15em] text-[#dfc79f] uppercase">
                  Erfolgreich abgeschlossen
                </p>
                <h2 className="mt-2 font-serif text-2xl font-semibold">
                  Deine Schulung ist geschafft
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">
                  {data.certificateReady
                    ? "Dein persönliches Zertifikat ist gültig und steht zum Download bereit."
                    : certificateStatusMessage(data.certificateStatus)}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              {data.certificateReady ? (
                <a
                  href="/api/certificate/download"
                  className={buttonStyles({ variant: "gold" })}
                >
                  <Download aria-hidden="true" className="size-4" />
                  Zertifikat herunterladen
                </a>
              ) : null}
              <Link
                href="/zertifikat"
                className={buttonStyles({
                  variant: "secondary",
                  className:
                    "border-white/30 bg-white/10 text-white hover:bg-white/15",
                })}
              >
                {data.certificateReady
                  ? "Zertifikat ansehen"
                  : data.certificateStatus
                    ? "Zertifikatsstatus ansehen"
                    : "Zertifikatsdaten prüfen"}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {!data.loadFailed && !current && !data.courseCompleted ? (
        <div className="mt-6">
          <DataNotice>
            Deine Lektionen sind noch nicht verfügbar. Bei Fragen hilft dir der
            Support.
          </DataNotice>
        </div>
      ) : null}
      {current && step ? (
        <div className={styles.overview}>
          <section aria-labelledby="next-lesson" className={styles.hero}>
            <div className={styles.heroImage}>
              <Image
                src="/brand/lea.png"
                alt=""
                loading="eager"
                fill
                sizes="(max-width: 760px) 55vw, 430px"
              />
            </div>
            <p className="text-[.68rem] font-extrabold tracking-[.15em] text-[#ead1a8] uppercase">
              Lektion {current.position} von {data.lessons.length}
            </p>
            <h2 id="next-lesson">{current.title}</h2>
            <div className="w-[64%] max-w-xs text-sm leading-5">
              <p className="font-bold text-[#ead1a8]">
                Schritt {step.number} von 3 · {step.title}
              </p>
              <p className="mt-1 text-white/90">{step.description}</p>
            </div>
            <Link
              href={step.href}
              className={buttonStyles({ className: styles.heroAction })}
            >
              {current.videoCompleted ? null : (
                <Play aria-hidden className="size-3.5 fill-current" />
              )}
              {step.label}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </section>
          <section
            className={styles.progressPanel}
            aria-labelledby="learning-progress"
          >
            <div className="flex items-center gap-4">
              <div
                className={styles.ring}
                style={
                  { "--filled": `${data.progressPercent}%` } as CSSProperties
                }
                role="progressbar"
                aria-label="Gesamtfortschritt"
                aria-valuenow={data.progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                {data.progressPercent} %
              </div>
              <div>
                <h2
                  id="learning-progress"
                  className="font-serif text-xl font-semibold text-navy"
                >
                  Fortschritt
                </h2>
                <p className="mt-1 text-xs font-semibold text-muted">
                  {data.completedCount} von {data.lessons.length} Lektionen
                  abgeschlossen
                </p>
              </div>
            </div>
            <dl className={styles.ledger}>
              <div>
                <dt>
                  <CirclePlay aria-hidden />
                  Videos
                </dt>
                <dd>
                  {data.lessons.filter((item) => item.videoCompleted).length} /{" "}
                  {data.lessons.length}
                </dd>
              </div>
              <div>
                <dt>
                  <MousePointer2 aria-hidden />
                  Praxisteile
                </dt>
                <dd>
                  {data.lessons.filter((item) => item.practiceCompleted).length}{" "}
                  / {data.lessons.length}
                </dd>
              </div>
              <div>
                <dt>
                  <ListChecks aria-hidden />
                  Tests
                </dt>
                <dd>
                  {data.lessons.filter((item) => item.quizPassed).length} /{" "}
                  {data.lessons.length}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      ) : null}

      {data.lessons.some((lesson) => lesson.id) ? (
        <section className="mt-8" aria-labelledby="learning-path">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2
              id="learning-path"
              className="font-serif text-2xl font-semibold text-navy"
            >
              Dein Lernweg
            </h2>
            <Link
              href="/schulung"
              className="flex min-h-11 items-center gap-2 text-sm font-bold text-navy hover:underline"
            >
              <BookOpen className="size-4" aria-hidden />
              Kursplan
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
            {data.lessons.map((lesson) => {
              const active = lesson.id === current?.id;
              const done = lesson.status === "completed";
              const locked = lesson.status === "locked";
              const next = lessonStep(lesson);
              const text = (
                <>
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular-nums sm:size-11 ${active ? "bg-navy text-white" : done ? "bg-success/10 text-success" : "bg-ivory text-muted"}`}
                  >
                    {done ? (
                      <Check aria-hidden className="size-5" />
                    ) : (
                      String(lesson.position).padStart(2, "0")
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-5 font-bold text-navy">
                      {lesson.title}
                    </span>
                    <span className="mt-1 block text-xs font-semibold text-muted">
                      {active
                        ? `Schritt ${next.number} von 3 · ${next.label}`
                        : `${done ? "Abgeschlossen" : locked ? "Gesperrt" : "Verfügbar"} · ${lesson.duration} Min.`}
                    </span>
                  </span>
                  {locked ? (
                    <LockKeyhole
                      className="size-4 shrink-0 text-muted"
                      aria-hidden
                    />
                  ) : (
                    <ChevronRight
                      className="size-5 shrink-0 text-navy"
                      aria-hidden
                    />
                  )}
                </>
              );
              const row =
                "flex min-h-[5rem] items-center gap-3 p-4 sm:gap-5 sm:px-6";
              return (
                <li key={lesson.slug}>
                  {locked ? (
                    <div className={row}>{text}</div>
                  ) : (
                    <Link
                      href={next.href}
                      aria-current={active ? "step" : undefined}
                      className={`${row} transition-colors hover:bg-ivory focus-visible:outline-offset-[-4px] ${active ? "bg-[#f6ede0] shadow-[inset_3px_0_var(--gold)]" : ""}`}
                    >
                      {text}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 text-sm font-semibold text-muted">
        <Link
          href="/profil?bereich=bestellungen"
          className="inline-flex min-h-11 items-center gap-2 hover:underline"
        >
          <FileText aria-hidden className="size-4" />
          Bestellungen & Rechnungen
        </Link>
        <Link
          href="/kontakt"
          className="inline-flex min-h-11 items-center gap-2 hover:underline"
        >
          <Headphones aria-hidden className="size-4" />
          Support
        </Link>
      </div>
    </div>
  );
}
