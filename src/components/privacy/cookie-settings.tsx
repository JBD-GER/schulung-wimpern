"use client";

import {
  BarChart3,
  CircleCheck,
  MousePointerClick,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";

import { usePrivacyConsent } from "@/components/privacy/consent-manager";
import { Button } from "@/components/ui/button";

export function CookieSettings() {
  const { consent, saving, error, saveConsent, openSettings } =
    usePrivacyConsent();
  const [saved, setSaved] = useState(false);

  async function choose(enabled: boolean) {
    setSaved(false);
    if (await saveConsent(enabled, enabled)) setSaved(true);
  }

  const options = [
    {
      title: "Notwendige Cookies",
      Icon: ShieldCheck,
      status: "Immer aktiv",
      detail:
        "Sie speichern deine Auswahl und sichern Anmeldung und Buchung. Stripe wird erst im Zahlungsschritt geladen.",
    },
    {
      title: "Anonyme Statistik",
      Icon: BarChart3,
      status: consent?.analytics ? "Aktiv" : "Aus",
      detail:
        "Vercel Web Analytics zeigt uns, über welche Seiten und Probelektionen Besucherinnen zum Angebot und zur Buchung gelangen. Wir zählen auch eingegangene Kursanfragen und prüfen, ob das Zahlungsformular lädt. Bis zum Ende der Sitzung im Tab merken wir uns dafür den Einstieg, die genutzten Proben, den Buchungslink und erreichte Schritte. Antworten, Formulareingaben und persönliche Kursseiten bleiben ausgenommen.",
    },
    {
      title: "Google Ads",
      Icon: MousePointerClick,
      status: consent?.marketing ? "Aktiv" : "Aus",
      detail:
        "Damit Google Aktionen unseren Anzeigen zuordnen kann, melden wir abgeschlossene Probelektionen, den Wechsel von der Probe zum Angebot und eingegangene Kursanfragen. Bei der Buchung zählen wir das Öffnen, die Bestätigung der Teilnehmer- und Rechnungsdaten sowie die Bereitschaft des Zahlungsformulars. Wir melden diese Schritte ohne deine Eingaben und merken sie uns bis zum Ende der Sitzung im Tab, um Doppelzählungen zu vermeiden. Bei Zahlungsstart und bestätigtem Kauf erhält Google zusätzlich den Nettobetrag nach Rabatt, die Währung und eine pseudonyme Vorgangs- oder Bestellkennung. Personalisierte Werbung und Remarketing bleiben aus.",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="divide-y divide-line rounded-3xl border border-line bg-white px-5 sm:px-7">
        {options.map(({ title, Icon, status, detail }) => (
          <section className="py-5" key={title}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-bold text-navy">
                <Icon
                  className="size-4 shrink-0 text-[#806135]"
                  aria-hidden="true"
                />
                {title}
              </h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${status === "Aus" ? "bg-ivory text-[#505b69]" : "bg-success/10 text-success"}`}
              >
                {status}
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-[#505b69]">{detail}</p>
          </section>
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button
          onClick={() => {
            setSaved(false);
            openSettings();
          }}
          disabled={saving}
        >
          Auswahl anpassen
        </Button>
        <Button
          variant="secondary"
          onClick={() => void choose(false)}
          disabled={saving}
        >
          Nur notwendige verwenden
        </Button>
        <Button
          variant="secondary"
          onClick={() => void choose(true)}
          disabled={saving}
        >
          Alle akzeptieren
        </Button>
      </div>
      {saved && !error ? (
        <p
          className="flex items-center gap-2 text-sm font-bold text-success"
          role="status"
        >
          <CircleCheck className="size-4" aria-hidden="true" />
          Deine Auswahl wurde gespeichert.
        </p>
      ) : null}
      {error ? (
        <p className="text-sm font-semibold text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <p className="text-xs leading-5 text-[#505b69]">
        {consent
          ? `Zuletzt geändert am ${new Date(consent.updatedAt).toLocaleString("de-DE")}. `
          : "Du hast noch keine Auswahl gespeichert. "}
        <a
          href="/datenschutz#cookie-einstellungen"
          className="font-bold text-navy underline underline-offset-4"
        >
          Mehr zum Datenschutz
        </a>
      </p>
    </div>
  );
}
