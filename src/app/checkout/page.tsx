import type { Metadata } from "next";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Infinity as Unlimited,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { PriceDisplay } from "@/components/marketing/price-display";
import { Logo } from "@/components/ui/logo";
import { COURSE_ACCESS_LABEL } from "@/data/access-policy";
import { COURSE } from "@/data/course";
import { optionalEnv } from "@/lib/env";
import { getPublicProduct } from "@/lib/server/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Schulungsplatz buchen",
  description:
    "Buche deine Online-Schulung in drei Schritten. Nach der Zahlung kannst du direkt loslegen.",
  robots: { index: false, follow: false },
};

const benefits = [
  [BookOpen, "7 Videolektionen und 28 Übungen"],
  [Award, "Zertifikat nach bestandenem Kurs"],
  [Unlimited, COURSE_ACCESS_LABEL],
] as const;

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string; resume?: string }>;
}) {
  const product = await getPublicProduct();
  const consentVersion = optionalEnv("CHECKOUT_CONSENT_VERSION") ?? "";
  const productName = product.name || COURSE.productName;
  const query = await searchParams;
  const paymentState = query.payment;
  const resumePayment =
    query.resume === "payment" &&
    (paymentState === "cancelled" || paymentState === "recovering");
  const paymentMessage =
    paymentState === "recovering" && resumePayment
      ? "Wir laden die Zahlung neu. Deine Angaben bleiben erhalten."
      : resumePayment
        ? "Die Zahlung wurde abgebrochen. Versuche es erneut oder wähle eine andere Zahlungsart."
        : paymentState === "cancelled"
          ? "Du hast die Buchung abgebrochen. Du kannst hier neu beginnen."
          : paymentState === "expired"
            ? "Die Zeit für die Zahlung ist abgelaufen. Bitte starte deine Buchung neu."
            : paymentState === "failed"
              ? "Die Zahlung wurde nicht bestätigt. Dein Zugang ist noch nicht freigeschaltet."
              : null;
  return (
    <main className="min-h-dvh bg-ivory">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1136px] items-center justify-between gap-2 px-4 py-3 sm:px-8 sm:py-4">
          <Logo />
          <span className="flex items-center gap-2 text-sm font-semibold text-navy">
            <LockKeyhole className="size-4 text-success" aria-hidden="true" />
            <span className="hidden sm:inline">Sichere Buchung</span>
            <span className="text-xs sm:hidden">Sicher</span>
          </span>
        </div>
      </header>

      <div className="group/booking mx-auto max-w-[1136px] px-4 pt-4 pb-8 sm:px-8 sm:py-8 lg:py-10">
        <Link
          href="/weiterbildung#buchen"
          className="mb-4 hidden items-center gap-2 text-sm font-semibold text-muted hover:text-navy lg:inline-flex"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Zurück zum Kurs
        </Link>
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-9">
          <section
            aria-labelledby="checkout-title"
            className="min-w-0 sm:rounded-3xl sm:border sm:border-line sm:bg-white sm:p-8 sm:shadow-soft lg:p-10"
          >
            <h1 id="checkout-title" className="sr-only">
              Deinen Schulungsplatz buchen
            </h1>
            <div className="mb-3 flex items-center gap-3 rounded-2xl bg-navy p-3 text-white group-has-[[data-checkout-step='3']]/booking:hidden lg:hidden">
              <Image
                src="/brand/wimpern-detail.webp"
                alt=""
                width={64}
                height={64}
                className="size-12 shrink-0 rounded-xl object-cover sm:size-16"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[0.82rem] leading-tight font-bold text-balance text-white wrap-anywhere sm:text-base">
                  {productName}
                </p>
                <p className="mt-1 text-xs text-white/85">
                  <PriceDisplay product={product} inline /> · Kein Abo
                </p>
              </div>
            </div>
            {paymentMessage && (
              <div
                className="mb-4 flex gap-3 rounded-xl border border-gold/30 bg-gold/5 p-4 text-sm leading-6 text-navy"
                role="status"
              >
                <AlertCircle
                  className="mt-0.5 size-5 shrink-0 text-gold"
                  aria-hidden="true"
                />
                <p>{paymentMessage}</p>
              </div>
            )}
            {process.env.NODE_ENV === "development" && !product.available ? (
              <aside className="rounded-2xl bg-ivory p-6 text-sm leading-6 text-navy">
                <h2 className="font-bold">Lokale Kursvorschau</h2>
                <p className="mt-1">
                  Zahlungen sind hier deaktiviert. Du kannst direkt mit einer
                  Übung starten.
                </p>
                <div className="mt-4 flex flex-wrap gap-4 font-bold underline underline-offset-4">
                  <Link href="/aufgaben">Aufgaben ausprobieren</Link>
                  <Link href="/weiterbildung">Zurück zum Kurs</Link>
                </div>
              </aside>
            ) : (
              <CheckoutFlow
                product={product}
                publishableKey={
                  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""
                }
                consentVersion={consentVersion}
                resumePayment={resumePayment}
              />
            )}
          </section>
          <aside className="min-w-0 lg:sticky lg:top-6" aria-label="Dein Kurs">
            <div className="overflow-hidden rounded-3xl bg-navy text-white shadow-soft">
              <div className="relative hidden aspect-[2.24] lg:block">
                <Image
                  src="/brand/wimpern-detail.webp"
                  alt=""
                  fill
                  sizes="405px"
                  className="object-cover object-[center_55%]"
                />
              </div>
              <div className="p-5 sm:p-7 lg:p-8">
                <p className="text-xs font-bold tracking-[0.14em] text-[#e6c799] uppercase">
                  1:1-Technik · Für Anfänger
                </p>
                <h2 className="mt-2 font-serif text-[clamp(1.25rem,2.1vw,1.65rem)] leading-tight font-semibold tracking-tight text-balance wrap-anywhere">
                  {productName}
                </h2>
                <ul className="mt-5 space-y-3 text-sm text-white/90">
                  {benefits.map(([Icon, label]) => (
                    <li key={label} className="flex items-center gap-3">
                      <Icon
                        className="size-[1.125rem] shrink-0 text-[#e6c799]"
                        aria-hidden="true"
                      />
                      {label}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 hidden items-center justify-between gap-2 border-t border-white/20 pt-5 group-has-[[data-checkout-step='3']]/booking:hidden lg:flex">
                  <PriceDisplay product={product} inverse />
                  <p className="text-sm font-semibold text-[#e6c799]">
                    Kein Abo
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs font-semibold text-muted">
              <ShieldCheck
                className="size-[1.125rem] shrink-0 text-success"
                aria-hidden="true"
              />
              Sichere Zahlung über Stripe
            </p>
          </aside>
        </div>
        <div className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-3 text-center text-sm text-muted">
          <Link
            href="/weiterbildung#buchen"
            className="inline-flex items-center gap-1 font-bold text-navy lg:hidden"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Zum Kurs
          </Link>
          <p>
            Fragen zur Buchung?{" "}
            <Link
              href="/kontakt"
              className="font-bold text-navy underline decoration-gold underline-offset-4"
            >
              Kontakt
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
