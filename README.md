# Schulung Wimpernverlängerung

Produktionsnaher Neuaufbau von `schulung-wimpernverlaengerung.de` als deutsche Online-Schulungsplattform für genau ein Produkt: **Online-Schulung Wimpernverlängerung & Wimpernstylistin – professionelle 1:1-Technik**.

Die Anwendung basiert auf Next.js 16 (App Router, React 19, TypeScript strict), Supabase/PostgreSQL, Stripe Checkout Sessions im aktuellen `ui_mode: elements`, Cloudflare Stream, Resend und privater PDF-Zertifikatserstellung.

## Enthalten

- Startseite und Kursdetailseite unter `/weiterbildung` mit zwei frei spielbaren Probelektionen, Dashboard-Einblicken, Kursplan und Buchung
- Einwilligungsdialog mit Consent Mode v2 im Basic Mode und getrennten Schaltern für Statistik und Google Ads
- FAQ, Kontakt und vorbereitete Rechtstextseiten
- Kontoerstellung im dreistufigen Checkout und sicherer Login
- Stripe Payment Element ohne Weiterleitung auf eine gehostete Checkout-Seite
- serverseitig aus Stripe geladener Produktname, Preis, Währung sowie verbindliche Steuer- und Gesamtsumme
- idempotente Stripe-Webhooks als einzige automatische Freischaltungsquelle
- geschütztes Dashboard, sieben sequenziell freigeschaltete Lektionen und privater Videoplayer
- versionsgebundener Videofortschritt mit Praxisfreigabe ab 90 % und Freigabe des Wissenstests nach vier gelösten Aufgaben pro Lektion
- fünf serverseitig bewertete Fragen je Lektion, 4/5-Bestehensgrenze und unbegrenzte Wiederholung
- private, idempotente PDF-Zertifikate mit nicht erratbarer Nummer, Hash und öffentlicher datensparsamer Prüfung
- transaktionale E-Mails mit HTML, Plain-Text, Event-Idempotenz und Zertifikatsanhang
- Profil-, Rechnungs-, Datenschutz- und rollenbasierter Adminbereich
- Supabase-Migrationen, RLS, Kurs-/Quiz-Seed und Importwerkzeug für Altteilnehmerinnen
- Sicherheitsheader, `noindex` für geschützte Seiten, Sitemap, robots.txt und Weiterleitungen
- Vitest-, Playwright- und Barrierefreiheitsprüfungen

## Interaktive Übungen lokal ansehen

Im Entwicklungsmodus öffnet `/aufgaben` alle 28 Praxisaufgaben und die Styling-Probelektion. Mit der Auswahl und den Pfeilen kann man direkt wechseln und die Lösung aufklappen. Die Vorschau speichert keinen Kursfortschritt. Direktlinks bleiben nach dem Neuladen erhalten. Beispiele sind `/aufgaben?aufgabe=8` für die Applikation und `/aufgaben?aufgabe=24` für das Erstgespräch. Im Produktionsbuild antwortet diese Route mit HTTP 404. Das öffentliche Beispiel ist unter `/#probelektion` und `/weiterbildung#probelektion` erreichbar.

Die Start- und Detailseite zeigen unter `#lernplattform` je drei Dashboard-Ansichten mit fiktiven Daten für Mobilgeräte und Desktop. Das gerahmte Zertifikatsmuster ist unter `#zertifikat` zu finden. Die Druckversion liegt in `output/pdf`. Die Entwicklerumgebung lädt auch nach einer positiven Auswahl keine Messskripte von Google oder Vercel.

### Vor dem Einsatz des neuen Lernpfads

1. Videoinhalte, Aufgaben, Herstellerhinweise und die statische Bewertungsangabe (fünf Sterne, 48 Bewertungen) fachlich bzw. anhand der Bewertungsunterlagen prüfen. Die Augenaufnahme ist eine generierte Illustration.
2. AGB und Datenschutztexte beschreiben die vier Praxisaufgaben je Lektion und die Speicherung des Abschlusszeitpunkts. Bei jeder inhaltlichen Änderung die Fassung und Prüfsumme nach der [Deployment-Anleitung](docs/DEPLOYMENT.md) aktualisieren.
3. Vor der App-Aktualisierung die Migration `20261218112748_lesson_practice.sql` anwenden. Hinweise zu bestehenden Kursabschlüssen stehen in [ARCHITECTURE.md](docs/ARCHITECTURE.md).
4. Signierte Videowiedergabe, Kursabschluss und Zertifikatsversand mit den vorgesehenen Diensten sowie den Checkout im Stripe-Testmodus prüfen. Der lokale Checkout führt bei fehlender Konfiguration keine echten Zahlungen aus.

## Voraussetzungen

- Node.js 22 oder neuer (entwickelt mit Node.js 24)
- npm 11 oder neuer
- Supabase-Projekt in einer passenden EU-Region
- Stripe-Konto mit genau einem aktiven Einmalpreis für das Kursprodukt
- Cloudflare-Stream-Konto mit signierten Videos
- verifizierte Absenderdomain bei Resend oder kompatiblem Anbieter
- Supabase CLI und Stripe CLI für lokale Integrationsprüfungen

## Lokale Installation

```bash
npm install
cp .env.example .env.local
npm run dev
```

Öffne anschließend `http://localhost:3000`. Ohne externe Zugangsdaten rendert die Anwendung sichere Nicht-verfügbar-Zustände; echte Anmeldung, Bezahlung, Videos, E-Mails und Zertifikatsspeicherung benötigen die konfigurierten Dienste.

## Datenbank

1. Initialisiere nach einem frischen Clone einmal die lokale Supabase-CLI-Konfiguration mit `supabase init`. Der Befehl darf die versionierten Dateien in `supabase/migrations`, `supabase/templates` und `supabase/seed.sql` nicht überschreiben.
2. Verknüpfe die Supabase CLI mit `supabase link --project-ref <PROJECT_REF>` ausschließlich mit dem vorgesehenen Stagingprojekt.
3. Prüfe die Migrationen in `supabase/migrations`.
4. Wende sie auf eine leere Staging-Datenbank an.
5. Lade die Kursdaten aus `supabase/seed.sql`.
6. Markiere Quizfragen erst nach Abgleich mit den Originalvideos als `published` beziehungsweise `approved`.

```bash
supabase init                  # einmalig nach frischem Clone
supabase start                 # lokale Entwicklungsdienste
supabase db reset              # lokale Entwicklungsdatenbank + Seed
supabase db push               # verknüpftes Staging-/Produktionsprojekt
```

Der Seed veröffentlicht keine ungeprüften Lösungsschlüssel automatisch. Der Kurs darf erst live gehen, wenn alle 35 Fragen redaktionell freigegeben wurden.

## Qualitätsprüfung

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm audit --omit=dev
```

Für vollständige Payment-/Webhook- und E-Mail-Tests sind Stripe-Testmodus, Supabase und ein Testabsender erforderlich. Siehe [Deployment](docs/DEPLOYMENT.md) und [Stripe-Konfiguration](docs/STRIPE.md).

## Wichtige Betriebsregeln

- Niemals über einen Return-URL-Parameter freischalten. Nur ein signaturgeprüfter, als bezahlt validierter Stripe-Webhook aktiviert ein Enrollment.
- Niemals `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, Cloudflare-Schlüssel oder E-Mail-API-Keys mit `NEXT_PUBLIC_` veröffentlichen.
- Keine Stream-UID oder richtigen Quizantworten an unberechtigte Browser ausgeben.
- Keine echten Anbieter-, Qualifikations-, Bewertungs- oder Zugriffsversprechen veröffentlichen, bevor sie belegt und freigegeben sind.
- Rechtstexte und vertragliche Checkout-Erklärungen sind technische Entwürfe, keine Rechtsberatung. Vor Livegang fachlich prüfen lassen.

## Dokumentation

- [Architektur](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Stripe](docs/STRIPE.md)
- [Cloudflare Stream](docs/CLOUDFLARE_STREAM.md)
- [E-Mail](docs/EMAIL.md)
- [Test- und Abnahmeplan](docs/TESTING.md)
- [SEO-Weiterleitungen](docs/REDIRECTS.md)
- [Sicherheitscheckliste](docs/SECURITY_CHECKLIST.md)
- [Datenschutzcheckliste](docs/PRIVACY_CHECKLIST.md)
- [Content- und Go-live-Freigabe](docs/CONTENT_RELEASE_CHECKLIST.md)
- [Migration bestehender Teilnehmerinnen](docs/MIGRATION.md)

## Externe Freigaben vor Produktion

Der Quellcode kann externe Tatsachen nicht ersetzen. Vor einem Go-live werden mindestens benötigt: vollständige Anbieterangaben, rechtlich geprüfte Rechtstexte und Checkout-Erklärungen einschließlich der unbefristeten Zugangsregelung, Stripe-Produkt/-Preis und Steuerkonfiguration, sieben Originalvideos plus deutsche Untertitel, freigegebene Kursleiterinnen-Texte/Bilder, freigegebenes Logo/Signatur sowie der Videoabgleich aller Quizfragen.
