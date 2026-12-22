# Datenschutz- und Cookie-Abnahme

Die Anwendung trennt notwendige Funktionen, freiwillige Statistik und
Google-Ads-Erfolgsmessung. Beide optionalen Dienste sind einzeln wählbar.

- Vercel Web Analytics wird erst nach protokollierter Zustimmung geladen.
- Ohne Zustimmung wird kein Analytics-Script eingebunden.
- Automatische Seitenaufrufe aus Admin, Dashboard, Profil, Kurs, Zertifikat,
  Checkout, Zahlungsbestätigung und Auth-Bereichen werden verworfen.
- Erlaubte Checkout-Funnel-Ereignisse enthalten keine Namen, E-Mail-Adressen,
  Session-, Bestell-, Zahlungs- oder Zertifikatskennungen. Query-Parameter und
  URL-Fragmente werden vor dem Versand entfernt.
- Nur mit `analytics` werden Einstieg, Probeweg, Angebotswechsel, Buchungslink
  und erreichte Schritte für die Statistik unterschieden. Das Vorbereiten der
  Stripe-Session, das einsatzbereite Formular und Ladefehler getrennt prüfen.
  Eingegangene Kursanfragen separat zählen.
- Nur mit `marketing` und auf der konfigurierten Produktionsdomain lädt das
  direkte Google-Tag im einfachen Einwilligungsmodus. Erst dann werden
  `ad_storage` und `ad_user_data` für die Conversion-Messung freigegeben.
  `ad_personalization` und `analytics_storage` bleiben verweigert.
  Die acht zusätzlichen Aktionen übermitteln je ein festes Ziel ohne Geldbetrag, Währung oder
  Transaktions-ID. Zahlungsstart und bestätigter Kauf bleiben getrennt und
  enthalten den geprüften Nettobetrag nach Rabatt, die Währung und jeweils
  eine eigene pseudonyme Kennung. Keine Verknüpfung mit Vercel-Kennungen.
- Stripe wird unabhängig von der Statistik-Einwilligung erst im aktiv
  aufgerufenen Zahlungsschritt geladen. Seine notwendigen Zahlungs- und
  Betrugspräventionsspeicherungen sind keine Marketingfreigabe.

## Abnahme der zusätzlichen Messpunkte

Im direkten Google-Tag `AW-17687107752` müssen „Funktionen für von Nutzern
bereitgestellte Daten zulassen“ und unter „Automatische Ereignisermittlung
verwalten“ die „Interaktionen mit Formular“ ausgeschaltet bleiben. Beide
Einstellungen wurden am 22.12.2026 in Version 2 veröffentlicht. Auch bei
unverändertem Website-Code kann eine Änderung im Google-Tag die übermittelten
Daten verändern. Nach Änderungen das echte Skript mit blockiertem Versand
und synthetischen Testdaten prüfen. Bei Formularen dürfen weder zusätzliche
Anfragen an `form-data` noch Hashwerte von Eingaben in den Conversion-Anfragen
erscheinen. Bei Abweichungen die Freigabe von `ad_user_data` aussetzen und
die Konfiguration vor erneuter Aktivierung nachprüfen.

1. Cookiebanner, Cookie-Einstellungen und Datenschutzhinweise gemeinsam
   prüfen. Im isolierten Test Google und Vercel abfangen und ausschließlich
   synthetische Eingaben verwenden. Für jede Kombination aus Statistik und
   Google Ads Netzwerkanfragen und Browserspeicher getrennt kontrollieren.
   Nur bei erteilter Einwilligung dürfen die jeweiligen optionalen Daten
   entstehen. Auch automatische URL- und Referrer-Felder auf Kennungen,
   Nachrichten, Antworten und Formulardaten prüfen.
2. Der Vermerk für den Weg zum Preisbereich bzw. zur Buchung gilt einmalig
   für höchstens 15 Sekunden im Arbeitsspeicher. Abweichendes Ziel, Fehler,
   Widerruf und Ablauf prüfen. Nachträgliche Zustimmung darf frühere
   Aktionen nicht auslösen. In `sessionStorage` bleiben die Kategorien der
   Statistik und die Markierungen der acht Ads-Aktionen nach Zweck getrennt
   bis zum Ende der Sitzung im Tab. Bei gesperrtem Speicher kann nach einem
   Neuladen die Zuordnung oder der Schutz vor Doppelzählung fehlen.
3. Für Zahlungsstarts die Markierungen im Tab und ausstehende Meldungen
   bis höchstens 48 Stunden prüfen, für Käufe die Markierungen im
   `localStorage` und ausstehende Meldungen bis höchstens 90 Tage.
   Widerruf, Ablauf und Versionswechsel müssen die jeweilige Messung
   stoppen. Die erreichbaren Speicherungen des betroffenen Zwecks prüfen,
   bei Google Ads auch `_gcl_*` und gegebenenfalls `_gcl_ls`. Die jeweils
   andere Auswahl und notwendige Buchungscookies müssen intakt bleiben.
4. Vor Freigabe den tatsächlichen Speicher- und Netzwerkbefund im
   zulässigen Testaufbau mit Tag Assistant und den Konto- und
   Aufbewahrungseinstellungen der Anbieter abgleichen. Auftragsverarbeitung,
   Drittlandübermittlungen und Rechtstexte fachlich prüfen. Ein lokaler
   Callback belegt weder Eingang noch Zuordnung bei Google Ads.

## Vor dem Produktionsstart

1. Für Vercel, Supabase, Cloudflare, Stripe und Resend die jeweils aktuellen
   DPA-/AVV-Unterlagen im richtigen Unternehmenskonto abschließen und
   exportieren. Unterauftragnehmerlisten und Drittlandmechanismen dokumentieren.
2. Die Supabase-Projektregion **eu-central-1** (Frankfurt) im produktiven Projekt
   erneut kontrollieren. Private Storage-Buckets und RLS dürfen nicht
   öffentlich gemacht werden.
3. Vercel Web Analytics im Produktionsprojekt aktivieren. In Preview und
   Produktion mit einem Browser-Netzwerkprotokoll prüfen:
   - vor einer Auswahl kein Analytics-Script,
   - bei „Nur notwendige“ weiterhin kein Analytics-Script,
   - nach Zustimmung nur öffentliche, bereinigte Pageviews,
   - nach Widerruf keine weiteren Analytics-Requests.
4. In Resend Öffnungs- und Linktracking für transaktionale Nachrichten
   deaktivieren. Dasselbe gilt für Supabase-Auth-Mails, weil umgeschriebene
   Einmal-Links die Anmeldung oder Wiederherstellung beeinträchtigen können.
5. Stripe nur mit den in **docs/STRIPE.md** beschriebenen Ereignissen,
   Rechnungsangaben und Steuerprüfungen freigeben. Keine zusätzlichen
   Werbeprodukte oder Marketing-Pixel aktivieren.
6. Cloudflare Stream ausschließlich mit signierten Videozugriffen und der
   kanonischen Domain betreiben. Keine öffentlichen Video-URLs in Lektionen
   speichern.
7. Lösch-, Auskunfts- und E-Mail-Fehlerprozesse im Adminbereich regelmäßig
   kontrollieren. Gesetzlich aufzubewahrende Rechnungs-, Bestell- und
   historische Vertragsnachweise dürfen nicht durch eine pauschale
   Kontolöschung entfernt werden.

## Consent-Version

**NEXT_PUBLIC_COOKIE_CONSENT_VERSION** versioniert die Auswahl im Cookiebanner.
Jede wesentliche Änderung der optionalen Statistik, ihrer Datenpunkte oder
Empfänger benötigt eine neue Version. Dadurch wird erneut nach einer Auswahl
gefragt.

**CHECKOUT_CONSENT_VERSION** versioniert dagegen die rechtlichen Bestätigungen
der konkreten Bestellung. Beide Werte haben unterschiedliche Zwecke und dürfen
nicht zusammengelegt werden.

Beide Versionswerte fließen über `scripts/legal-text-environment.json` in den
Rechtstext-Hash ein. Für den Entwurf vor `npm run legal:hash` die vorgesehene
Cookie-Version und die zutreffenden Anbieterwerte im Prüfprozess verwenden.
Der Hash mit der bisherigen Cookie-Version passt nach dem Wechsel nicht mehr.
Den geprüften Stand aus Texten, Konfiguration und Hash gemeinsam ausrollen.
Bis dahin die bestehende Produktionsfreigabe und den Liveverkauf unverändert
lassen.

## Rechtliche Veröffentlichungsfreigabe

Die technischen Texte bleiben mit **LEGAL_TEXTS_APPROVED=false** im
Entwurfsmodus. Nach qualifizierter Prüfung:

1. Registerstatus und gegebenenfalls Registergericht/-nummer eintragen sowie
   ausdrücklich dokumentieren, ob bereits eine W-IdNr. zugeteilt wurde.
2. Die eigene Entscheidung zur Verbraucherstreitbeilegung als geprüften Text
   eintragen.
3. **npm run legal:hash** ausführen und den vollständigen Wert als
   **CHECKOUT_LEGAL_TEXT_HASH** setzen.
4. Erst dann **LEGAL_TEXTS_APPROVED=true** setzen.

Der Hash ist kein Geheimnis. Er ist der reproduzierbare Fingerabdruck der
freigegebenen Rechtstexte, der Zugangsregelung, der verbindlichen
Checkout-Erklärungen und der konkreten Anbieterwerte aus `.env.local`
beziehungsweise Vercel. Der Build berechnet
denselben Wert erneut und blockiert den Verkauf bei jeder Abweichung. Der Hash
wird zusammen mit der Checkout-Einwilligung gespeichert.
Technische oder rein gestalterische Änderungen an Checkout und Cookiebanner
sind nicht Bestandteil dieses Fingerabdrucks. Die erfassten Textquellen stehen
abschließend in `scripts/legal-text-files.json`.

## Offizielle Anbieterinformationen

- Vercel DPA: <https://vercel.com/legal/dpa>
- Vercel Analytics Privacy: <https://vercel.com/docs/analytics/privacy-policy>
- [Google-Einwilligungsmodus](https://developers.google.com/tag-platform/security/concepts/consent-mode?hl=de)
- [Google-Cookies](https://policies.google.com/technologies/cookies?hl=de) und [Speicherung von Anzeigenklicks](https://support.google.com/tagmanager/answer/7549390?hl=de)
- Supabase Datenschutz: <https://supabase.com/privacy>
- Cloudflare DPA: <https://www.cloudflare.com/cloudflare-customer-dpa/>
- Stripe DPA: <https://stripe.com/legal/dpa>
- Stripe Cookie-Liste: <https://stripe.com/cookie-settings>
- Resend DPA: <https://resend.com/legal/dpa>
