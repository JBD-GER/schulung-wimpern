import type { Metadata } from "next";
import { CalendarDays, Globe, ReceiptText } from "lucide-react";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { SectionHeading } from "@/components/marketing/section-heading";
import { StilDeskSection } from "@/components/marketing/stildesk";
import { Container } from "@/components/ui/container";

const title = "Kooperationen – 15 % Rabatt auf StilDesk";
const description =
  "Organisiere deine Website, Kundinnen, Termine, Zahlungen und Rechnungen mit StilDesk. Mit deiner Kursbuchung sicherst du dir dauerhaft 15 % Rabatt auf die Software.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/kooperationen" },
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: "/kooperationen",
    title,
    description,
    images: [
      {
        url: "/brand/stildesk/website.webp",
        alt: "Beispiel für die Website eines Wimpernstudios mit StilDesk",
      },
    ],
  },
};

const benefits = [
  {
    icon: Globe,
    title: "Deine eigene Website",
    text: "Zeige deine Wimpernsets, Leistungen und Preise. Kundinnen können dir direkt über die Seite eine Terminanfrage schicken, auch während du gerade behandelst.",
  },
  {
    icon: CalendarDays,
    title: "Das nächste Refill planen",
    text: "Wann war deine Kundin zuletzt da? In ihrer Kundenakte findest du frühere Termine und Leistungen. Im Kalender planst du direkt die passende Zeit fürs Refill ein.",
  },
  {
    icon: ReceiptText,
    title: "Weniger Papierkram",
    text: "StilDesk erstellt die Rechnung automatisch aus den Termindaten. Du ordnest Zahlungen zu und siehst auf einen Blick, welche Beträge noch offen sind.",
  },
];

export default function CooperationsPage() {
  return (
    <MarketingShell>
      <StilDeskSection partnerPage />
      <section className="bg-white py-14 sm:py-20">
        <Container className="max-w-[1280px]">
          <SectionHeading
            eyebrow="StilDesk im Wimpernstudio"
            title={
              <>
                Mehr Zeit für <em>deine Kundinnen</em>
              </>
            }
          />
          <ul className="mt-9 grid gap-8 md:grid-cols-3 lg:gap-14">
            {benefits.map(({ icon: Icon, title, text }) => (
              <li key={title} className="border-t border-line pt-6">
                <Icon
                  className="size-7 text-[#875932]"
                  strokeWidth={1.5}
                  aria-hidden
                />
                <h3 className="mt-4 font-serif text-xl font-semibold text-navy lg:text-2xl">
                  {title}
                </h3>
                <p className="mt-3 leading-7 text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </MarketingShell>
  );
}
