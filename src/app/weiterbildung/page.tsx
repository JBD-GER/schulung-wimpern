import type { Metadata } from "next";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Star,
  CirclePlay,
  ListChecks,
  MousePointerClick,
  Sparkles,
} from "lucide-react";
import { DashboardTour } from "@/components/marketing/dashboard-tour";
import { CourseImpressions } from "@/components/marketing/course-impressions";
import s from "@/components/marketing/academy.module.css";
import Link from "next/link";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { PriceDisplay } from "@/components/marketing/price-display";
import { SectionHeading } from "@/components/marketing/section-heading";
import { StilDeskSection } from "@/components/marketing/stildesk";
import {
  BookingSection,
  CertificateSection,
  CourseFacts,
  Instructor,
  QuestionsSection,
  SampleLesson,
} from "@/components/marketing/sections";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { COURSE, FAQS, LESSONS } from "@/data/course";
import { getPractice } from "@/data/practice";
import { getPublicProduct } from "@/lib/server/catalog";

export const dynamic = "force-dynamic";
const title = "1:1-Wimpernverlängerung – Kursinhalte und Preis";
const description =
  "Entdecke alle sieben Videolektionen, interaktive Übungen und Wissenstests. Probiere einen Studiofall gratis aus und buche die Weiterbildung mit Zertifikat.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/weiterbildung" },
  openGraph: {
    title,
    description,
    type: "website",
    url: "/weiterbildung",
    locale: "de_DE",
    images: [
      {
        url: "/brand/wimpern-detail.webp",
        alt: "Wimpernverlängerung im Detail",
      },
    ],
  },
};

function Curriculum({ active }: { active: number }) {
  return (
    <section
      id="inhalte"
      className="border-y border-line bg-ivory py-14 sm:py-20"
    >
      <Container className="grid items-start gap-8 lg:grid-cols-[.69fr_1.31fr] lg:gap-14">
        <div className="lg:sticky lg:top-28">
          <SectionHeading
            eyebrow="Dein Lehrplan"
            title={
              <>
                Was du im Kurs <em>lernst</em>
              </>
            }
            description="Öffne eine Lektion und sieh dir die Themen im Video und die vier dazugehörigen Aufgaben an."
          />
          <p className="mt-5 text-sm leading-6 text-muted">
            Ab 90 % Videofortschritt kannst du die Aufgaben lösen. Danach folgt
            der Wissenstest. Vier von fünf richtigen Antworten reichen für die
            nächste Lektion. Du kannst beliebig oft wiederholen.
          </p>
          <ButtonLink href="#buchen" className="mt-6 rounded-full shadow-none">
            Zum Preis <ArrowRight size={16} />
          </ButtonLink>
        </div>
        <ol className="min-w-0 border-t border-line">
          {LESSONS.map((lesson) => {
            const exercise = getPractice(lesson.position);
            return (
              <li id={lesson.slug} key={lesson.slug}>
                <details
                  className="group border-b border-line open:border-gold/50 open:bg-[#fbf7f1]"
                  open={lesson.position === active}
                >
                  <summary className="grid cursor-pointer list-none grid-cols-[auto_1fr_auto] items-start gap-3 px-4 py-5 marker:content-none sm:gap-5 sm:p-6 [&::-webkit-details-marker]:hidden">
                    <span className="font-serif text-xl font-semibold text-[#845d2c] sm:text-2xl">
                      0{lesson.position}
                    </span>
                    <span>
                      <span className="block hyphens-auto font-serif text-lg leading-snug font-semibold tracking-tight text-navy sm:text-[1.32rem]">
                        {lesson.title}
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-muted">
                        <span className="flex items-center gap-1">
                          <CirclePlay size={14} aria-hidden />
                          {lesson.duration} Min.
                        </span>
                        <span className="flex items-center gap-1">
                          <MousePointerClick size={14} aria-hidden />
                          {exercise.tasks.length} Aufgaben
                        </span>
                      </span>
                    </span>
                    <ChevronDown
                      size={20}
                      className="mt-1 text-[#825b28] transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <div className="mx-4 border-t border-line py-5 text-sm leading-6 text-[#4c5868] sm:mx-6 sm:py-6">
                    <p>{lesson.summary}</p>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      <div>
                        <h3 className="mb-2 flex items-center gap-2 font-bold text-navy">
                          <CirclePlay size={16} aria-hidden />
                          Im Video
                        </h3>
                        <ul className="grid gap-1.5">
                          {lesson.topics.map((topic) => (
                            <li key={topic} className="flex gap-2">
                              <Check
                                className="mt-1 size-4 shrink-0 text-success"
                                aria-hidden
                              />
                              {topic}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="mb-2 flex items-center gap-2 font-bold text-navy">
                          <Sparkles size={16} aria-hidden />
                          {exercise.title}
                        </h3>
                        <ol className="grid gap-1.5">
                          {exercise.tasks.map((task, i) => (
                            <li className="flex gap-2" key={task.title}>
                              <span className="font-bold text-[#86602e]">
                                {i + 1}.
                              </span>{" "}
                              {task.title}
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                    <p className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-xs font-bold">
                      <ListChecks size={17} aria-hidden />
                      Wissenstest mit fünf Fragen
                    </p>
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}

function CourseGuide() {
  return (
    <section
      id="online-schulung"
      aria-labelledby="technik-lernen"
      className="bg-navy text-white"
    >
      <Container className="py-14 sm:py-20 lg:py-24">
        <p className="mb-5 text-xs font-extrabold tracking-[.16em] text-[#edcea3] uppercase">
          Für Einsteigerinnen
        </p>
        <h2
          id="technik-lernen"
          className="max-w-3xl font-serif text-[clamp(1.6rem,6.6vw,2.95rem)] leading-[1.14] font-semibold tracking-tight"
        >
          Wimpernverlängerung online lernen mit der{" "}
          <em className="text-[#edcea3]">1:1-Technik</em>
        </h2>
        <div className="mt-8 grid gap-8 border-t border-white/20 pt-8 md:grid-cols-2 md:gap-14">
          <div>
            <h3 className="font-serif text-xl leading-snug font-semibold sm:text-2xl">
              Wie entsteht ein natürliches Wimpernset?
            </h3>
            <p className="mt-4 leading-7 text-white/85">
              Bei der klassischen 1:1-Wimpernverlängerung setzt du eine einzelne
              Extension auf eine geeignete Naturwimper. Schon die Verteilung der
              Längen verändert den Look. Im Kurs kannst du das am selben Auge
              vergleichen. Setze die längsten Wimpern zunächst in die Mitte und
              verschiebe die Betonung anschließend nach außen.
            </p>
            <p className="mt-4 leading-7 text-white/85">
              Diesen Plan für die einzelnen Zonen nennt man Lash Mapping. Im
              Beratungsgespräch mit Nina übst du, wie du ihren Wunsch nach etwas
              mehr Länge in einen solchen Plan übersetzt.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-xl leading-snug font-semibold sm:text-2xl">
              Wie übst du zu Hause mit der Pinzette?
            </h3>
            <p className="mt-4 leading-7 text-white/85">
              Für die Online-Schulung reichen ein Smartphone, Tablet oder
              Computer und eine stabile Internetverbindung. Du kannst ohne
              Vorkenntnisse starten. Halte das Video an der Stelle an, an der
              Lea eine Wimper isoliert. Probiere den Ablauf zuerst am Bildschirm
              aus und wiederhole ihn dann an Trainingswimpern.
            </p>
            <p className="mt-4 leading-7 text-white/85">
              Für die Handgriffe brauchst du ein Übungsmodell, Einzelwimpern,
              eine Isolierpinzette und eine Greifpinzette. In der
              Materiallektion zeigt dir Lea, wie du die Werkzeuge auswählst und
              deinen Arbeitsplatz vorbereitest.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}

export default async function CourseDetails({
  searchParams,
}: {
  searchParams: Promise<{ lektion?: string }>;
}) {
  const [product, query] = await Promise.all([
    getPublicProduct(),
    searchParams,
  ]);
  const active = LESSONS.find((l) => l.slug === query.lektion)?.position ?? 2;
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");
  const url = base + "/weiterbildung";
  const schema = {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": base + "/#course",
    name: COURSE.productName,
    url,
    image: base + "/brand/wimpern-detail.webp",
    description,
    inLanguage: "de-DE",
    educationalLevel: COURSE.level,
    timeRequired: "PT7H",
    provider: {
      "@type": "Organization",
      "@id": base + "/#organization",
      name: "Schulung Wimpernverlängerung",
      url: base,
    },
    hasPart: LESSONS.map((l) => ({
      "@type": "LearningResource",
      name: l.title,
      position: l.position,
      url: url + "?lektion=" + l.slug + "#" + l.slug,
    })),
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: "online",
      courseWorkload: "PT7H",
      instructor: { "@type": "Person", name: "Lea Kirfel" },
      offers:
        product.available && product.unitAmount !== null
          ? {
              "@type": "Offer",
              url: base + "/checkout",
              price: (product.unitAmount / 100).toFixed(2),
              priceCurrency: product.currency.toUpperCase(),
              availability: "https://schema.org/InStock",
            }
          : undefined,
    },
  };
  return (
    <MarketingShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <section className={`${s.cover} ${s.detail}`}>
        <div className={s.photo}>
          <CourseImpressions portrait />
        </div>
        <div className={s.intro}>
          <nav
            aria-label="Brotkrümelnavigation"
            className="mb-6 flex items-center gap-3 text-xs font-semibold text-muted"
          >
            <Link href="/" className="hover:underline">
              Startseite
            </Link>
            <span aria-hidden>/</span>
            <span aria-current="page">Weiterbildung</span>
          </nav>
          <p className={s.tag}>Onlinekurs für Einsteigerinnen</p>
          <h1 className={s.detailTitle}>
            Wimpernverlängerung <em>mit der 1:1-Technik</em>
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-3 text-sm text-navy">
            <span className="flex items-center gap-1 text-[#ad762e]">
              <span className="sr-only">5 von 5 Sternen</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  size={17}
                  strokeWidth={1}
                  fill="currentColor"
                  aria-hidden
                />
              ))}
            </span>
            <span className="font-semibold">48 Bewertungen</span>
          </p>
          <div className="mt-6 hidden h-[clamp(12rem,58vw,24rem)] overflow-hidden max-[859px]:block">
            <CourseImpressions />
          </div>
          <p className="mt-5 max-w-[33rem] leading-7 text-muted lg:text-[1.05rem] lg:leading-8">
            Eine Extension auf eine Naturwimper. Lea zeigt dir vom ersten
            Mapping bis zum fertigen Set, worauf es ankommt. Du übst am
            Bildschirm und vertiefst die Handgriffe am Übungsmodell.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-line pt-5 sm:gap-9">
            <PriceDisplay product={product} />
            <ButtonLink
              href="/checkout"
              data-funnel-checkout="detail"
              size="lg"
              className="rounded-full shadow-none max-[413px]:px-4 max-[413px]:text-sm max-[359px]:w-full"
            >
              Kurs buchen <ArrowRight size={17} aria-hidden />
            </ButtonLink>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <Check size={16} aria-hidden />
            Unbefristeter Zugang · Kein Abo
          </p>
          <div className="mt-3 flex flex-wrap gap-x-6 text-sm font-bold text-navy">
            <a
              className="py-3 underline decoration-gold underline-offset-4"
              href="#inhalte"
            >
              Kursinhalte ansehen
            </a>
            <a
              className="flex items-center gap-2 py-3 underline decoration-gold underline-offset-4"
              href="#probelektion"
            >
              <MousePointerClick size={16} aria-hidden />
              Wimper setzen
            </a>
          </div>
        </div>
      </section>
      <CourseFacts product={product} />
      <CertificateSection />
      <DashboardTour />
      <SampleLesson />
      <Curriculum active={active} />
      <CourseGuide />
      <QuestionsSection faqs={FAQS.slice(0, 10)} />
      <Instructor />
      <StilDeskSection />
      <BookingSection product={product} detail />
    </MarketingShell>
  );
}
