"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, ChevronDown, ShieldCheck, X } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { PrivacyConsent } from "@/lib/privacy-consent";
import styles from "./consent-dialog.module.css";

type ConsentDialogProps = {
  initialConsent: PrivacyConsent | null;
  showSettings: boolean;
  onDismiss: () => void;
  onSave: (analytics: boolean, marketing: boolean) => Promise<boolean>;
  saving: boolean;
  error: string | null;
};

export function ConsentDialog({
  initialConsent,
  showSettings,
  onDismiss,
  onSave,
  saving,
  error,
}: ConsentDialogProps) {
  const title = useRef<HTMLHeadingElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [expanded, setExpanded] = useState(showSettings);
  const [analytics, setAnalytics] = useState(
    initialConsent?.analytics ?? false,
  );
  const [marketing, setMarketing] = useState(
    initialConsent?.marketing ?? false,
  );

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && showSettings && !saving) onDismiss();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay}>
          <Dialog.Content
            className={styles.sheet}
            aria-modal="true"
            aria-busy={saving}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              if (
                showSettings &&
                document.activeElement instanceof HTMLElement
              ) {
                previousFocus.current = document.activeElement;
              }
              title.current?.focus({ preventScroll: true });
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              previousFocus.current?.focus({ preventScroll: true });
            }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[0.68rem] font-extrabold tracking-[0.14em] text-[#806135] uppercase">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Cookie-Einstellungen
                </div>
                {showSettings ? (
                  <Dialog.Close
                    className="-m-2 grid size-11 place-items-center rounded-full hover:bg-beige/40"
                    aria-label="Cookie-Einstellungen schließen"
                    disabled={saving}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </Dialog.Close>
                ) : null}
              </div>

              <Dialog.Title
                ref={title}
                tabIndex={-1}
                className="mt-3 font-serif text-[1.65rem] leading-tight font-semibold tracking-[-0.035em] sm:text-[2rem]"
              >
                Deine Privatsphäre
              </Dialog.Title>
              <Dialog.Description className="mt-3 text-sm leading-[1.65] text-[#495463]">
                Notwendige Cookies sichern Anmeldung und Buchung. Du
                entscheidest getrennt, ob wir mit Vercel die Nutzung der Website
                auswerten und mit Google Ads den Erfolg unserer Anzeigen messen
                dürfen. Dabei geht es auch um Probelektionen, Buchungen und
                Kursanfragen. Du kannst beide Einwilligungen jederzeit
                widerrufen.
              </Dialog.Description>

              <button
                type="button"
                className="mt-1 flex min-h-11 items-center gap-2 rounded-md text-sm font-bold"
                aria-expanded={expanded}
                aria-controls="consent-options"
                onClick={() => setExpanded(!expanded)}
                disabled={saving}
              >
                Auswahl anpassen
                <ChevronDown
                  className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              <div
                hidden={!expanded}
                id="consent-options"
                className={styles.options}
              >
                <div className="flex items-center justify-between gap-2">
                  <span>Notwendig</span>
                  <span className="flex items-center gap-1 text-xs text-success">
                    <Check className="size-4" aria-hidden="true" />
                    Immer aktiv
                  </span>
                </div>
                <label>
                  <span>Anonyme Statistik</span>
                  <span className={styles.hint} id="analytics-hint">
                    Vercel Web Analytics zählt öffentliche Seitenaufrufe,
                    Schritte von der Probe bis zum Kauf, Ladefehler beim
                    Bezahlen und eingegangene Kursanfragen. Die Statistik
                    enthält keine Formulareingaben.
                  </span>
                  <input
                    type="checkbox"
                    aria-label="Anonyme Statistik"
                    aria-describedby="analytics-hint"
                    checked={analytics}
                    disabled={saving}
                    onChange={(event) => setAnalytics(event.target.checked)}
                  />
                </label>
                <label>
                  <span>Google Ads</span>
                  <span className={styles.hint} id="marketing-hint">
                    Google kann abgeschlossene Proben, den Wechsel zum Angebot,
                    Buchungsschritte und Kursanfragen einem Anzeigenklick
                    zuordnen. Nur bei Zahlungsstart und bestätigtem Kauf melden
                    wir auch Nettobetrag nach Rabatt, Währung und eine
                    pseudonyme Kennung. Personalisierte Werbung bleibt aus.
                  </span>
                  <input
                    type="checkbox"
                    aria-label="Google Ads"
                    aria-describedby="marketing-hint"
                    checked={marketing}
                    disabled={saving}
                    onChange={(event) => setMarketing(event.target.checked)}
                  />
                </label>
              </div>
              {error ? (
                <p
                  className="my-3 text-sm font-semibold text-danger"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}
            </div>
            <div>
              <div className={styles.actions}>
                <Button
                  onClick={() => void onSave(false, false)}
                  disabled={saving}
                >
                  Nur notwendige
                </Button>
                <Button
                  onClick={() =>
                    void (expanded
                      ? onSave(analytics, marketing)
                      : onSave(true, true))
                  }
                  disabled={saving}
                >
                  {saving
                    ? "Wird gespeichert …"
                    : expanded
                      ? "Auswahl speichern"
                      : "Alle akzeptieren"}
                </Button>
              </div>
              <div className="mt-2 -mb-3 flex justify-center gap-6 text-xs font-semibold text-[#505b69] underline decoration-stone-300 underline-offset-4">
                <a
                  className="flex min-h-11 items-center"
                  href="/datenschutz#cookie-einstellungen"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Datenschutz
                </a>
                <a
                  className="flex min-h-11 items-center"
                  href="/impressum"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Impressum
                </a>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
