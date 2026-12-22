import {
  ArrowRight,
  Award,
  BadgeCheck,
  CirclePlay,
  Hand,
  Infinity as InfinityIcon,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CertificatePreview } from "@/components/marketing/certificate-preview";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import {
  PriceDisplay,
  publicPrice,
  type PublicProductView,
} from "@/components/marketing/price-display";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Probelektion } from "@/components/studio/probelektion";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { LESSONS, VIDEO_MINUTES } from "@/data/course";
import { practiceCount } from "@/data/practice";

export function CourseFacts({ product }: { product: PublicProductView }) {
  const { price, tax } = publicPrice(product);
  return (
    <div className="bg-navy text-white">
      <Container className="max-w-[1380px]">
        <ul className="grid grid-cols-2 gap-y-6 py-7 sm:py-9 lg:grid-cols-4">
          {[
            {
              icon: CirclePlay,
              label: `${LESSONS.length} Lernvideos`,
              text: `${Math.floor(VIDEO_MINUTES / 60)} Std. ${VIDEO_MINUTES % 60} Min. Laufzeit`,
            },
            {
              icon: Hand,
              label: `${practiceCount} Aufgaben`,
              text: "Interaktiv üben",
            },
            { icon: Award, label: "Zertifikat", text: "Als persönliches PDF" },
          ].map(({ icon: Icon, label, text }) => (
            <li
              key={label}
              className="flex flex-col gap-2 border-white/20 pl-4 even:border-l odd:pl-0 sm:flex-row sm:items-center sm:gap-4 sm:pl-9 lg:justify-center lg:border-l lg:pl-0 lg:first:justify-start lg:first:border-0"
            >
              <Icon
                aria-hidden
                className="size-6 shrink-0 text-[#e4c59a] sm:size-8"
                strokeWidth={1.4}
              />
              <div>
                <p className="font-serif text-[1.07rem] font-semibold tracking-tight sm:text-[1.4rem]">
                  {label}
                </p>
                <p className="mt-1 text-[.7rem] text-white/80 sm:text-sm">
                  {text}
                </p>
              </div>
            </li>
          ))}
          <li className="border-l border-white/20 pl-4 sm:pl-9 lg:pl-0">
            <a
              className="group flex h-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 lg:justify-end"
              href="#buchen"
            >
              <InfinityIcon
                aria-hidden
                className="size-6 shrink-0 text-[#e4c59a] sm:size-8"
                strokeWidth={1.4}
              />
              <div>
                <p className="font-serif text-[1.07rem] font-semibold tracking-tight sm:text-[1.4rem]">
                  {price} einmalig
                </p>
                <p className="mt-1 text-[.7rem] text-white/80 sm:text-sm">
                  {tax} · Kein Abo
                </p>
              </div>
              <ArrowRight
                size={17}
                className="hidden transition-transform group-hover:translate-x-1 xl:block"
                aria-hidden
              />
            </a>
          </li>
        </ul>
      </Container>
    </div>
  );
}

export function SampleLesson() {
  return (
    <section
      className="bg-white py-14 sm:py-20 lg:py-24"
      aria-label="Kostenlose Probelektion"
    >
      <Container className="max-w-[1280px] max-sm:px-3">
        <div className="mb-8 grid gap-3 max-sm:px-2 md:grid-cols-[1.1fr_1fr] md:items-end md:gap-12">
          <SectionHeading
            eyebrow="Kostenlose Probelektion"
            title={
              <>
                Setze deine <em>erste Wimper</em>
              </>
            }
          />
          <p className="max-w-lg leading-7 text-muted">
            Tippe auf die Werkzeuge und setze eine Extension am Übungsstreifen.
            Danach kannst du Mias Wimpern stylen und die Wirkung direkt am Auge
            vergleichen.
          </p>
        </div>
        <Probelektion />
      </Container>
    </section>
  );
}

export function CertificateSection() {
  return (
    <section
      id="zertifikat"
      className="border-y border-line bg-white py-14 sm:py-20"
    >
      <Container className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
        <CertificatePreview className="order-last mx-auto w-full max-w-[36rem] lg:order-first" />
        <div>
          <SectionHeading
            eyebrow="Dein Abschluss"
            title={
              <>
                Dein persönliches <em>Zertifikat</em>
              </>
            }
            description="Wenn du alle sieben Lektionen bestanden hast, bestätigst du deinen Namen. Du erhältst dein Zertifikat per E-Mail und im Dashboard. Das PDF kannst du in DIN A4 ausdrucken und einrahmen."
          />
          <Link
            href="/zertifikat/pruefen"
            className="mt-5 inline-flex items-center gap-2 py-2 text-sm font-bold text-navy underline decoration-gold underline-offset-4"
          >
            <BadgeCheck aria-hidden className="size-5" /> Zertifikatsnummer
            prüfen
          </Link>
          <p className="mt-4 text-sm leading-6 text-muted">
            Das Zertifikat bestätigt deinen Kursabschluss. Es ist kein staatlich
            anerkannter Berufsabschluss.
          </p>
        </div>
      </Container>
    </section>
  );
}

export function BookingSection({
  product,
  detail = false,
}: {
  product: PublicProductView;
  detail?: boolean;
}) {
  return (
    <section id="buchen" className="bg-navy text-white py-14 sm:py-20">
      <Container>
        <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-center lg:gap-12">
          <div>
            <p className="mb-4 text-xs font-bold tracking-[.16em] text-[#edcea3] uppercase">
              Online-Schulung mit Lea Kirfel
            </p>
            <h2 className="font-serif text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
              Lerne die 1:1-Technik in deinem Tempo
            </h2>
            <ul className="mt-6 grid gap-3 text-sm leading-6 text-white/85">
              {(
                [
                  [
                    CirclePlay,
                    "7 Videolektionen mit insgesamt ca. 7 Stunden Lernzeit inklusive Übungen und Tests",
                  ],
                  [
                    Hand,
                    `${practiceCount} interaktive Aufgaben und 7 Wissenstests`,
                  ],
                  [Award, "Persönliches Abschlusszertifikat als PDF"],
                  [
                    InfinityIcon,
                    "Unbefristeter Zugang nach bestätigter Zahlung",
                  ],
                  [ReceiptText, "Rechnung in deinem Teilnehmerbereich"],
                ] as const
              ).map(([Icon, text]) => (
                <li key={text} className="flex gap-3">
                  <Icon
                    className="mt-0.5 size-5 shrink-0 text-[#edcea3]"
                    aria-hidden
                  />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-white/20 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
            <PriceDisplay product={product} inverse />
            <ButtonLink
              href="/checkout"
              data-funnel-checkout="price"
              variant="gold"
              size="lg"
              className="mt-6 w-full rounded-full bg-[#eed3a9] hover:bg-[#fae4bf]"
            >
              Kurs buchen <ArrowRight size={17} aria-hidden />
            </ButtonLink>
            <p className="mt-4 flex items-center gap-2 text-xs text-white/80">
              <ShieldCheck size={16} />
              Einmalzahlung über Stripe · Kein Abo
            </p>
            {!detail && (
              <Link
                className="mt-4 inline-block py-1 text-sm font-semibold underline underline-offset-4"
                href="/weiterbildung"
              >
                Alle Kursdetails
              </Link>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}

export function QuestionsSection({ faqs }: { faqs: readonly FaqItem[] }) {
  return (
    <section id="faq" className="py-14 sm:py-20">
      <Container>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <SectionHeading
            eyebrow="Häufige Fragen"
            title={
              <>
                Vor deiner <em>Buchung</em>
              </>
            }
          />
          <Link
            href="/fragen"
            className="flex items-center gap-2 py-2 text-sm font-bold text-navy"
          >
            Alle Fragen <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <FaqList items={faqs} />
      </Container>
    </section>
  );
}

export function Instructor() {
  return (
    <section id="lea" className="bg-[#f5efe8] py-14 sm:py-20">
      <Container className="grid items-center gap-8 md:grid-cols-[.85fr_1.15fr] lg:gap-20">
        <div className="relative aspect-[5/4] overflow-hidden rounded-t-full md:aspect-[4/5]">
          <Image
            src="/brand/lea.png"
            alt="Lea Kirfel in ihrem Studio"
            fill
            className="object-cover object-[50%_20%]"
            sizes="(min-width:768px) 430px, 94vw"
          />
        </div>
        <div>
          <SectionHeading
            eyebrow="Deine Kursleiterin"
            title={
              <>
                Lerne <em>Lea Kirfel</em> kennen
              </>
            }
            description="Lea arbeitet seit über sieben Jahren als selbstständige Wimpernstylistin und führt ihr eigenes Studio. Im Kurs zeigt sie dir, wie aus dem Wunsch einer Kundin ein konkreter Plan für ihr Styling wird."
          />
          <p className="mt-4 leading-7 text-muted">
            Du siehst, wie sie ihren Arbeitsplatz vorbereitet, Längen auswählt
            und einzelne Extensions setzt. Anschließend wendest du ihre
            Beispiele in den Studiofällen selbst an.
          </p>
        </div>
      </Container>
    </section>
  );
}
