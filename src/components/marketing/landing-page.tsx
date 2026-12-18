import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  MousePointerClick,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { FaqItem } from "./faq-list";
import { MarketingShell } from "./marketing-shell";
import type { PublicProductView } from "./price-display";
import { SectionHeading } from "./section-heading";
import { StilDeskSection } from "./stildesk";
import {
  BookingSection,
  CertificateSection,
  CourseFacts,
  Instructor,
  QuestionsSection,
  SampleLesson,
} from "./sections";
import { DashboardTour } from "./dashboard-tour";
import { CourseImpressions } from "./course-impressions";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { LESSONS } from "@/data/course";
import s from "./academy.module.css";

const topicsByLesson = [
  "Studioalltag und Datenschutz",
  "Die 1:1-Technik Schritt für Schritt",
  "Vorbereitung und Pflege",
  "Materialien und Werkzeuge",
  "Kleber und Remover",
  "Kundinnen gewinnen",
  "Praxis vom Mapping bis zum Refill",
];

export function LandingPage({
  product,
  faqs,
}: {
  product: PublicProductView;
  faqs: readonly FaqItem[];
}) {
  return (
    <MarketingShell>
      <section id="schulung" className={s.cover}>
        <div className={s.intro}>
          <p className={s.tag}>1:1-Technik mit Zertifikat</p>
          <h1 className={s.homeTitle}>
            Wimpernverlängerung <em>online lernen.</em>
          </h1>
          <p className="max-w-[30rem] text-[.98rem] leading-7 text-muted lg:text-[1.1rem] lg:leading-8">
            Schau Lea beim Arbeiten über die Schulter. Im Video siehst du jeden
            Handgriff, am digitalen Modell setzt du deine erste Wimper selbst.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 max-[365px]:gap-x-3 gap-y-2 sm:mt-8 lg:gap-x-5">
            <ButtonLink
              href="/weiterbildung"
              size="lg"
              className="min-h-12 rounded-full px-5 text-sm shadow-none max-[365px]:px-3.5 max-[365px]:text-[.8rem] min-[480px]:min-h-14 min-[480px]:px-7 lg:text-[.96rem]"
            >
              Kurs entdecken <ArrowRight size={17} aria-hidden />
            </ButtonLink>
            <a
              href="#probelektion"
              className="inline-flex min-h-12 items-center gap-2 text-sm font-bold text-navy max-[365px]:text-[.8rem] underline decoration-gold underline-offset-[6px] hover:text-[#835629] lg:text-[.96rem]"
            >
              <MousePointerClick
                className="max-[365px]:hidden"
                size={18}
                strokeWidth={1.6}
                aria-hidden
              />{" "}
              Wimper setzen
            </a>
          </div>
          <a href="#lea" className={s.byline}>
            <div className="relative size-12 shrink-0 overflow-hidden rounded-full bg-beige sm:size-14">
              <Image
                src="/brand/lea.png"
                alt=""
                fill
                sizes="160px"
                className="origin-[58%_21%] scale-[2.4] object-cover object-top"
              />
            </div>
            <div>
              <p className="font-serif text-lg font-semibold leading-tight text-navy">
                Lea Kirfel
              </p>
              <p className="mt-1 text-[.78rem] text-muted sm:text-sm">
                Wimpernstylistin und deine Kursleiterin
              </p>
            </div>
            <ArrowDownRight
              className="ml-auto shrink-0 text-[#865b2a]"
              size={19}
              aria-hidden
            />
          </a>
        </div>
        <div className={s.photo}>
          <CourseImpressions />
        </div>
      </section>
      <CourseFacts product={product} />
      <SampleLesson />
      <DashboardTour />
      <section id="inhalte" className="bg-white py-14 sm:py-20 lg:py-24">
        <Container className="grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-16">
          <div>
            <SectionHeading
              eyebrow="Dein Lehrplan"
              title={
                <>
                  Vom ersten Gespräch <em>bis zum Refill</em>
                </>
              }
              description="Lea führt dich durch einen kompletten Studiotermin. Du lernst, wie du einen Look planst, Material auswählst und einzelne Extensions sauber setzt."
            />
            <p className="mt-4 leading-7 text-muted">
              Zu jeder Videolektion gehören vier Aufgaben und ein Wissenstest.
              Du kannst direkt mit den Grundlagen beginnen.
            </p>
            <ButtonLink
              href="/weiterbildung#inhalte"
              className="mt-6 rounded-full shadow-none"
            >
              Alle Kursinhalte <ArrowRight size={17} />
            </ButtonLink>
          </div>
          <ol className="divide-y divide-line border-y border-line">
            {LESSONS.map(({ position, duration, slug }) => (
              <li key={slug}>
                <Link
                  href={`/weiterbildung?lektion=${slug}#${slug}`}
                  className="group flex items-center gap-3 py-5 font-semibold text-navy sm:gap-5"
                >
                  <span className="font-serif text-xl text-[#875d28]">
                    0{position}
                  </span>
                  <span className="grow text-sm group-hover:underline sm:text-base">
                    {topicsByLesson[position - 1]}
                  </span>
                  <span className="shrink-0 text-xs font-medium text-muted tabular-nums">
                    {duration} Min.
                  </span>
                  <ArrowUpRight
                    size={17}
                    aria-hidden
                    className="shrink-0 transition-transform group-hover:translate-x-1"
                  />
                </Link>
              </li>
            ))}
          </ol>
        </Container>
      </section>
      <Instructor />
      <CertificateSection />
      <QuestionsSection faqs={faqs} />
      <StilDeskSection />
      <BookingSection product={product} />
    </MarketingShell>
  );
}
