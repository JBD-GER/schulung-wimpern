import { ArrowRight, ArrowUpRight, TicketPercent } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "./section-heading";
import { StilDeskPreview } from "./stildesk-preview";
import s from "./academy.module.css";

const discount = "Dauerhaft 15 % Rabatt";
const linkStyle =
  "inline-flex min-h-11 items-center gap-2 text-sm font-bold text-navy underline decoration-gold underline-offset-4 hover:text-[#875932]";

export function StilDeskSection({
  partnerPage = false,
}: {
  partnerPage?: boolean;
}) {
  return (
    <section
      id="stildesk"
      aria-label="Kooperation mit StilDesk"
      className="border-y border-line bg-[#fbf8f6] py-10 sm:py-16 lg:py-20"
    >
      <Container className="grid max-w-2xl items-center gap-8 lg:max-w-[1280px] lg:grid-cols-[1fr_1.08fr] lg:gap-14 xl:gap-20">
        <div>
          {partnerPage ? (
            <>
              <nav
                aria-label="Brotkrümelnavigation"
                className="mb-7 flex gap-2 text-xs font-semibold text-muted"
              >
                <Link href="/" className="hover:underline">
                  Startseite
                </Link>
                <span aria-hidden>/</span>
                <span aria-current="page">Kooperationen</span>
              </nav>
              <p className={s.tag}>Unser Softwarepartner</p>
              <h1 className="mt-4">
                Dein Studioalltag <em className="block">mit StilDesk</em>
              </h1>
              <p className="mt-5 max-w-xl leading-7 text-muted sm:text-[1.06rem] sm:leading-8">
                StilDesk ist die All-in-One-Software für Studios und Salons. Von
                der ersten Anfrage auf deiner Website bis zur Rechnung fürs
                Refill organisierst du alles an einem Ort.
              </p>
            </>
          ) : (
            <SectionHeading
              eyebrow="Dein Vorteil zur Schulung"
              title={
                <>
                  {discount} <em className="block">auf StilDesk</em>
                </>
              }
              description="StilDesk ist die All-in-One-Software für Studios und Salons. Erstelle deine eigene Website und verwalte Kundinnen, Termine und Zahlungen. Die Rechnungen schreibt StilDesk automatisch."
            />
          )}
          <div className="mt-6 flex items-start gap-3 border-t border-[#e1d8ce] pt-5">
            <TicketPercent
              className="size-6 shrink-0 text-[#875932]"
              strokeWidth={1.6}
              aria-hidden
            />
            <div className="text-sm leading-6 text-muted">
              {partnerPage && (
                <h2 className="mb-1 text-lg font-bold text-navy">
                  {discount} auf StilDesk
                </h2>
              )}
              <p className="font-bold text-navy">
                Regulär 12,90 € pro Monat inkl. MwSt.
              </p>
              <p className="mt-1">
                Nach der Kursbuchung erhältst du deinen Rabattcode automatisch
                in einer separaten{" "}
                <span className="whitespace-nowrap">E-Mail.</span> Das
                StilDesk-Abo ist optional.
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-6">
            <ButtonLink
              href={partnerPage ? "/weiterbildung#buchen" : "#buchen"}
              className="rounded-full shadow-none max-[413px]:px-4"
            >
              Kurs &amp; Preis <ArrowRight size={16} aria-hidden />
            </ButtonLink>
            {partnerPage ? (
              <a
                href="https://stildesk.com/"
                target="_blank"
                rel="noopener noreferrer sponsored"
                className={linkStyle}
              >
                StilDesk.com <ArrowUpRight size={16} aria-hidden />
              </a>
            ) : (
              <Link href="/kooperationen" className={linkStyle}>
                StilDesk entdecken <ArrowRight size={16} aria-hidden />
              </Link>
            )}
          </div>
        </div>
        <StilDeskPreview />
      </Container>
    </section>
  );
}
