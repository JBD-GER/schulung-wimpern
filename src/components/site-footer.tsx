import { ArrowUpRight, Mail, Phone } from "lucide-react";
import { contactPhone } from "@/lib/contact-phone";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";

const footerLinks = [
  { label: "Kurs & Preis", href: "/weiterbildung" },
  { label: "Probelektion", href: "/#probelektion" },
  { label: "Zertifikat prüfen", href: "/zertifikat/pruefen" },
  { label: "Häufige Fragen", href: "/fragen" },
  { label: "Einblick ins Dashboard", href: "/#lernplattform" },
  { label: "Kooperationen", href: "/kooperationen" },
  { label: "Teilnehmer-Login", href: "/login" },
] as const;

const legalLinks = [
  { label: "Impressum", href: "/impressum" },
  { label: "Datenschutz", href: "/datenschutz" },
  { label: "AGB", href: "/agb" },
  { label: "Cookie-Einstellungen", href: "/cookie-einstellungen" },
] as const;

export function SiteFooter() {
  const supportEmail = process.env.SUPPORT_EMAIL;
  const phone = contactPhone();

  return (
    <footer className="border-t border-white/10 bg-navy text-white">
      <Container className="py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-[1.45fr_0.7fr_0.9fr]">
          <div className="max-w-md">
            <Logo inverse />
            <p className="mt-6 text-sm leading-7 text-white/62">
              Lerne die 1:1-Technik mit Lea Kirfel. Sieben Videolektionen, 28
              praktische Übungen und dein persönliches Zertifikat begleiten dich
              vom ersten Mapping bis zum Refill.
            </p>
          </div>

          <div>
            <p className="text-xs font-extrabold tracking-[0.16em] text-[#e7cda6] uppercase">
              Orientierung
            </p>
            <nav className="mt-5 grid gap-3" aria-label="Footer-Navigation">
              {footerLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="w-fit text-sm font-semibold text-white/72 transition-colors hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <p className="text-xs font-extrabold tracking-[0.16em] text-[#e7cda6] uppercase">
              Kontakt
            </p>
            <p className="mt-5 text-sm leading-6 text-white/62">
              Fragen zur Schulung, Buchung oder Lernplattform? Wir helfen dir
              gerne weiter.
            </p>
            {supportEmail ? (
              <a
                href={`mailto:${supportEmail}`}
                className="mt-4 flex max-w-full items-center gap-2 text-sm font-bold text-white hover:text-gold [overflow-wrap:anywhere]"
              >
                <Mail className="size-4" aria-hidden="true" />
                {supportEmail}
              </a>
            ) : (
              <Link
                href="/kontakt"
                className="mt-4 flex max-w-full items-center gap-2 text-sm font-bold text-white hover:text-gold [overflow-wrap:anywhere]"
              >
                Zum Kontaktformular
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            )}
            {phone && (
              <a
                href={phone.href}
                className="mt-1 flex min-h-11 w-fit items-center gap-2 text-sm font-bold text-white hover:text-gold"
              >
                <Phone className="size-4" aria-hidden="true" />
                {phone.display}
              </a>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-5 border-t border-white/10 pt-7 text-xs text-white/70 lg:flex-row lg:items-center lg:justify-between">
          <p>© {new Date().getFullYear()} Schulung Wimpernverlängerung</p>
          <nav
            className="flex flex-wrap gap-x-5 gap-y-3"
            aria-label="Rechtliche Hinweise"
          >
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="py-2 transition-colors hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </Container>
    </footer>
  );
}
