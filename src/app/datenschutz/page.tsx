import type { Metadata } from "next";

import {
  LegalDocument,
  ProviderAddress,
} from "@/components/marketing/legal-document";
import { getReleaseContract, legalPageMetadata } from "@/lib/server/release";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return legalPageMetadata({
    title: "Datenschutz",
    description:
      "Datenschutzhinweise für Website, Checkout und Lernplattform der Schulung Wimpernverlängerung.",
    draftDescription:
      "Technisch vollständiger Entwurf der Datenschutzerklärung für die Schulung Wimpernverlängerung.",
    canonical: "/datenschutz",
  });
}

export default function PrivacyPage() {
  const release = getReleaseContract();
  const provider = release.legal.releasedProvider ?? release.legal.provider;

  return (
    <LegalDocument
      eyebrow="Datenschutz"
      title="Datenschutzerklärung"
      introduction="Diese Hinweise erklären, welche personenbezogenen Daten auf der öffentlichen Website, beim Checkout und in der persönlichen Lernplattform verarbeitet werden."
    >
      <section>
        <h2>1. Verantwortliche Stelle</h2>
        <ProviderAddress provider={provider} showContact />
        <p>
          Für Datenschutzanfragen kannst du die oben genannte E-Mail-Adresse
          verwenden. Ein Datenschutzbeauftragter ist nicht benannt, sofern auf
          dieser Seite keine gesonderten Kontaktdaten veröffentlicht sind.
        </p>
      </section>

      <section>
        <h2>2. Überblick und Rechtsgrundlagen</h2>
        <p>
          Wir verarbeiten Daten für die Bereitstellung und Absicherung der
          Website, die Zahlungsabwicklung, die Vertragserfüllung, den
          Kursfortschritt, Wissenstests, Zertifikate, Support sowie die
          Erfüllung gesetzlicher Pflichten. Mit deiner jeweiligen Einwilligung
          messen wir außerdem die Nutzung der Website und den Erfolg unserer
          Anzeigen.
        </p>
        <ul>
          <li>
            Art. 6 Abs. 1 Buchst. b DSGVO für vorvertragliche Maßnahmen,
            Checkout, Konto, Kurszugang und Vertragserfüllung,
          </li>
          <li>
            Art. 6 Abs. 1 Buchst. c DSGVO für handels- und steuerrechtliche
            Aufbewahrungs- und Nachweispflichten,
          </li>
          <li>
            Art. 6 Abs. 1 Buchst. f DSGVO für stabilen Betrieb, IT-Sicherheit,
            Missbrauchs- und Betrugsabwehr sowie die Geltendmachung oder Abwehr
            von Ansprüchen und
          </li>
          <li>
            Art. 6 Abs. 1 Buchst. a DSGVO in Verbindung mit § 25 Abs. 1 TDDDG
            für die freiwillige anonyme Webstatistik und die getrennt wählbare
            Erfolgsmessung mit Google Ads.
          </li>
        </ul>
        <p>
          Soweit Angaben für Vertragsschluss oder Leistungserbringung benötigt
          werden, ist die Bereitstellung erforderlich. Ohne diese Angaben kann
          die Buchung oder der jeweilige Dienst nicht ausgeführt werden.
        </p>
      </section>

      <section>
        <h2>3. Websiteaufruf und Hosting über Vercel</h2>
        <p>
          Die Anwendung wird über Vercel bereitgestellt. Beim Seitenaufruf
          werden technisch notwendige Verbindungsdaten verarbeitet, zum Beispiel
          IP-Adresse, Zeitpunkt, angeforderte Ressource, Referrer-Information,
          Browser- und Geräteinformationen sowie Sicherheitsereignisse. Das ist
          erforderlich, um Inhalte auszuliefern, Fehler zu beheben und Angriffe
          abzuwehren. Rechtsgrundlage ist Art. 6 Abs. 1 Buchst. f DSGVO.
        </p>
        <p>
          Empfänger ist Vercel Inc., USA, einschließlich eingesetzter
          Unterauftragnehmer. Soweit Daten außerhalb des Europäischen
          Wirtschaftsraums verarbeitet werden, stützt sich die Übermittlung auf
          die jeweils anwendbaren Garantien nach Kapitel V DSGVO, insbesondere
          Angemessenheitsbeschlüsse oder EU-Standardvertragsklauseln. Weitere
          Informationen findest du in den{" "}
          <a href="https://vercel.com/legal/privacy-policy">
            Datenschutzhinweisen von Vercel
          </a>
          .
        </p>
      </section>

      <section>
        <h2>4. Checkout vor der Zahlung</h2>
        <p>
          Im Checkout verarbeiten wir Vor- und Nachname, E-Mail-Adresse,
          Rechnungs- und Bestelldaten, den gewählten Preis, die dokumentierten
          rechtlichen Bestätigungen sowie bei einer neuen Buchung den
          Einweg-Hash eines zufällig erzeugten Startpassworts. Wir speichern
          nur den bcrypt-Hash. Dein persönliches Passwort kannst du nach der
          Zahlung über einen Link per E-Mail festlegen.
          Vor einer bestätigten Zahlung werden diese Angaben
          ausschließlich als befristeter Checkout-Vorgang geführt. Für einen
          abgebrochenen, fehlgeschlagenen oder abgelaufenen Checkout wird kein
          Teilnehmerkonto, keine bezahlte Bestellung und keine Kurseinschreibung
          angelegt.
        </p>
        <p>
          Eine zusätzliche E-Mail-Bestätigung vor der Zahlung ist nicht
          erforderlich. Ist die Adresse bereits registriert, muss stattdessen
          das bestehende Konto angemeldet sein. Zusätzlich verwenden wir einen
          zufälligen, im Browser gespeicherten Checkout-Nachweis. Dieser
          Browser-Nachweis enthält weder Passwort noch Zahlungsdaten.
          Rechtsgrundlagen sind Art. 6 Abs. 1 Buchst. b und f DSGVO.
        </p>
      </section>

      <section>
        <h2>5. Konto, Datenbank und Dateispeicher über Supabase</h2>
        <p>
          Erst nach bestätigter Zahlung wird ein Teilnehmerkonto angelegt oder
          das vor der Zahlung angemeldete bestehende Konto verwendet.
          Verarbeitet werden insbesondere Name, E-Mail-Adresse, Konto- und
          Sitzungskennungen, Verifizierungsstatus, Bestellzuordnung,
          Einschreibung, Kursfortschritt und private Dateireferenzen. Der
          temporäre Passwort-Hash einer neuen Buchung wird nach erfolgreicher
          Kontoanlage aus dem Checkout-Vorgang entfernt; Supabase speichert
          Passwörter ebenfalls ausschließlich als kryptografische Hashs.
        </p>
        <p>
          Authentifizierung, Datenbank und privater Dateispeicher werden über
          Supabase Inc., USA, bereitgestellt. Das Supabase-Projekt ist in der
          Region eu-central-1 (Frankfurt) angelegt. Zugriffe von Supabase und
          Unterauftragnehmern außerhalb des EWR können dennoch nicht vollständig
          ausgeschlossen werden; hierfür gelten die anwendbaren
          Übermittlungsinstrumente nach Kapitel V DSGVO. Weitere Informationen:{" "}
          <a href="https://supabase.com/privacy">Datenschutz bei Supabase</a>.
        </p>
      </section>

      <section>
        <h2>6. Zahlung, Betrugsprävention und Rechnung über Stripe</h2>
        <p>
          Die Zahlungsoberfläche wird erst geladen, wenn du den Zahlungsschritt
          aktiv aufrufst. Stripe verarbeitet dabei je nach Zahlungsart Name,
          E-Mail-Adresse, Rechnungsanschrift, Steuerangaben, IP-Adresse, Geräte-
          und Betrugssignale sowie die eigentlichen Zahlungsdaten. Vollständige
          Karten- oder Kontodaten werden nicht auf unseren Servern gespeichert.
        </p>
        <p>
          Wir erhalten und speichern die für Vertrag, Freischaltung,
          Rückerstattung und Rechnung nötigen Referenzen und Statusdaten,
          insbesondere Stripe-Kunden-, Checkout-, Zahlungs- und
          Rechnungskennungen, Preis, Betrag, Währung und Steuerbetrag. Eine
          Kurseinschreibung erfolgt ausschließlich nach einem von Stripe
          signierten, serverseitig geprüften Zahlungsereignis.
        </p>
        <p>
          Empfänger ist für Kundinnen im EWR regelmäßig Stripe Payments Europe,
          Limited, Irland, mit Unternehmen der Stripe-Gruppe und
          Unterauftragnehmern. Stripe verarbeitet bestimmte Daten, insbesondere
          zur gesetzlichen Compliance und Betrugsprävention, auch in eigener
          Verantwortlichkeit. Rechtsgrundlagen sind Art. 6 Abs. 1 Buchst. b, c
          und f DSGVO. Informationen zu internationalen Übermittlungen und
          eigenen Verarbeitungen enthält das{" "}
          <a href="https://stripe.com/de/privacy">Stripe Privacy Center</a>.
        </p>
      </section>

      <section>
        <h2>7. Videofortschritt, Praxisaufgaben und Wissenstests</h2>
        <p>
          Für den Lernpfad verarbeiten wir Einschreibung, Kursversion,
          freigeschaltete Lektionen, die höchste erreichte Videoposition,
          Fortschrittszeitpunkte, Testversuche, abgegebene Antworten und
          Ergebnisse. Du kannst vorspulen. Die erreichte Position kann dadurch
          den Fortschritt erhöhen. Ab 90 Prozent öffnen sich die Praxisaufgaben.
          Für deren Abschluss prüfen wir die eingereichten Lösungen auf dem
          Server. Im Lernstand speichern wir den Abschlusszeitpunkt der
          Übungseinheit, keine einzelnen Übungsantworten. Anschließend wird der
          Wissenstest verfügbar. Nach bestandenem Test wird die nächste Lektion
          freigegeben. Bereits bestandene oder anerkannte Lektionen bleiben
          abgeschlossen.
        </p>
        <p>
          Die Daten dienen der Vertragserfüllung nach Art. 6 Abs. 1 Buchst. b
          DSGVO und sind ausschließlich dem jeweiligen Konto sowie besonders
          berechtigten Administratorinnen zugänglich. Die Übungshilfen für die
          Praxisaufgaben werden im Browser bereitgestellt. Die Lösungsschlüssel
          für Wissenstests werden vor der Abgabe nicht an den Browser
          übertragen.
        </p>
      </section>

      <section>
        <h2>8. Geschützte Videos über Cloudflare Stream</h2>
        <p>
          Die Videos werden über Cloudflare Stream ausgeliefert. Vor der
          Wiedergabe prüfen wir Konto, Kurszugang und Freischaltung und erzeugen
          einen kurzlebigen, signierten Zugriff. Cloudflare kann dabei
          insbesondere IP-Adresse, Geräte- und Browserdaten, Video- und
          Tokenkennung sowie Wiedergabe- und Sicherheitsdaten verarbeiten.
        </p>
        <p>
          Empfänger ist Cloudflare Inc., USA, einschließlich verbundener
          Unternehmen und Unterauftragnehmer. Die Auslieferung erfolgt über ein
          globales Netzwerk; deshalb können Verarbeitungen außerhalb des EWR
          stattfinden. Rechtsgrundlagen sind Art. 6 Abs. 1 Buchst. b und f
          DSGVO. Es gelten die geeigneten Garantien des Cloudflare-DPA.
          Ergänzend gelten die{" "}
          <a href="https://www.cloudflare.com/privacypolicy/">
            Datenschutzhinweise von Cloudflare
          </a>
          .
        </p>
      </section>

      <section>
        <h2>9. Abschluss und Zertifikat</h2>
        <p>
          Nach erfolgreichem Abschluss verarbeiten wir den von dir bestätigten
          Zertifikatsnamen, Kurs und Kursversion, Ausstellungsdatum,
          Zertifikatsnummer, Dateireferenz und technische Prüfsumme. Das private
          PDF wird nur einmal erzeugt und danach inhaltlich nicht automatisch
          verändert. Eine spätere Korrektur muss gesondert geprüft werden.
        </p>
        <p>
          Auf der öffentlichen Zertifikatsprüfung werden nur Gültigkeitsstatus,
          Kursname, Ausstellungsdatum und Zertifikatsnummer angezeigt. Ein
          vollständiger Name wird dort nur angezeigt, wenn dafür eine gesonderte
          wirksame Einwilligung vorliegt.
        </p>
      </section>

      <section>
        <h2>10. Transaktionale E-Mails und Kontakt</h2>
        <p>
          Soweit vor der Deaktivierung der elektronischen Widerrufsfunktion
          Erklärungen eingegangen sind, bleiben Name, Vertragsidentifikation,
          Bestätigungs-E-Mail, Erklärungstext, Eingangszeit, Eingangsnummer und
          technischer Integritätsnachweis als historischer Vertragsnachweis
          gespeichert. Rechtsgrundlage ist Art. 6 Abs. 1 Buchst. c DSGVO für
          gesetzliche Dokumentationspflichten sowie Art. 6 Abs. 1 Buchst. f
          DSGVO für den Nachweis und die Verteidigung von Ansprüchen.
        </p>
        <p>
          Für Verifizierung, Zugang, Zahlungs- und Bestellinformationen,
          Kursabschluss, Zertifikat, gegebenenfalls historische
          Eingangsbestätigungen sowie sicherheitsrelevante Kontoereignisse
          verarbeiten wir Empfängeradresse, Namen, Vorlagentyp, notwendigen
          Nachrichteninhalt, Ereigniskennungen und Zustellstatus. Der Versand
          erfolgt über Plus Five Five, Inc. (Resend), USA. Für Übermittlungen
          gelten insbesondere Angemessenheitsmechanismen und
          EU-Standardvertragsklauseln gemäß dem Resend-DPA. Weitere
          Informationen:{" "}
          <a href="https://resend.com/legal/privacy-policy">
            Datenschutzhinweise von Resend
          </a>
          .
        </p>
        <p>
          Bei Kontaktanfragen verarbeiten wir Name, E-Mail-Adresse, Thema,
          Nachricht und notwendige Schutzinformationen. Rechtsgrundlage ist Art.
          6 Abs. 1 Buchst. b DSGVO bei vertragsbezogenen Anliegen, ansonsten
          Art. 6 Abs. 1 Buchst. f DSGVO. Wir verwenden keine Öffnungs- oder
          Klickmessung für Werbe-E-Mails.
        </p>
        <p>
          Eine Einwilligung in optionale Schulungs-Neuigkeiten kann erst nach
          der Buchung im Profil erteilt und dort jederzeit widerrufen werden.
          Dafür speichern wir E-Mail-Adresse, Einwilligungsstatus, Textversion
          und Zeitpunkt auf Grundlage von Art. 6 Abs. 1 Buchst. a DSGVO. Ein
          Versand würde über Resend erfolgen. Die Adresse wird nach Widerruf
          nicht mehr für solche Nachrichten verwendet; der Nachweis der
          Einwilligung beziehungsweise ihres Widerrufs wird nur für die Dauer
          möglicher Nachweispflichten aufbewahrt. Im Checkout wird keine
          Newsletter-Einwilligung abgefragt und die Entscheidung wird nicht an
          Vercel Analytics übermittelt.
        </p>
      </section>

      <section>
        <h2>11. Freiwillige Webstatistik über Vercel Web Analytics</h2>
        <p>
          Mit deiner Zustimmung nutzen wir Vercel Web Analytics, um zu erkennen,
          welche Wege zum Kurs führen und wo Buchungen abbrechen. Wir werten
          öffentliche Seitenaufrufe und ausgewählte Ereignisse zusammengefasst
          aus. Dabei können Zeitpunkt, Seitenpfad ohne URL-Parameter oder
          Fragment, verweisende Seite, grobe Region, Gerätetyp, Betriebssystem
          und Browser verarbeitet werden.
        </p>
        <p>
          Wir unterscheiden den Einstieg über die Startseite oder die Kursseite,
          Beginn und Abschluss der öffentlichen Probelektionen „Wimper setzen“
          und „Mias Styling“, den Wechsel zum Angebot und den verwendeten
          Buchungslink. So können wir Buchungen mit einer, beiden oder keiner
          Probe vergleichen. Fehlende Zuordnungen weisen wir gesondert aus.
        </p>
        <p>
          Bei der Buchung zählen wir die erreichten Schritte bis zur
          Zahlungsbestätigung sowie Abbrüche, Verzögerungen und Fehler. Wir
          unterscheiden, ob Stripe die Zahlung vorbereitet hat, das
          Zahlungsformular tatsächlich bereit ist oder ein Ladefehler auftritt.
          Separat zählen wir eingegangene Fragen zur Schulung.
        </p>
        <p>
          Wir verwenden dafür feste Ereignisnamen und Kategorien. Wir senden
          keine Antworten, Kontaktinhalte, Formulareingaben, Nutzer-, Bestell-,
          Zahlungs- oder Zertifikatskennungen als Statistikdaten und verknüpfen
          keine Besucherkennungen mit Google Ads.
        </p>
        <p>
          Automatische Aufrufe von Admin-, Dashboard-, Profil-, Kurs-,
          Zertifikats-, Checkout-, Zahlungsbestätigungs- und Anmeldeseiten sind
          von der Statistik ausgeschlossen. Laut den{" "}
          <a href="https://vercel.com/docs/analytics/privacy-policy">
            Datenschutzhinweisen von Vercel Web Analytics
          </a>{" "}
          verwendet der Dienst keine Drittanbieter-Cookies und verwirft die aus
          der Anfrage gebildete Besuchersitzung nach 24 Stunden. Die
          Verarbeitung startet ausschließlich nach Einwilligung gemäß Art. 6
          Abs. 1 Buchst. a DSGVO und § 25 Abs. 1 TDDDG. Du kannst sie unter{" "}
          <a href="/cookie-einstellungen">Cookie-Einstellungen</a> jederzeit mit
          Wirkung für die Zukunft widerrufen.
        </p>
      </section>

      <section>
        <h2>12. Freiwillige Google-Ads-Conversion-Messung</h2>
        <p>
          Wenn du gesondert zustimmst, laden wir das Google-Tag von Google
          Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Wir
          prüfen damit, welche Aktionen Google unseren Anzeigen zuordnen kann.
          Auch wenn du ohne Anzeige zu uns kommst, können die folgenden
          Ereignisse an Google übermittelt werden.
        </p>
        <ul>
          <li>
            Wir erfassen die Abschlüsse der beiden öffentlichen Probelektionen
            „Wimper setzen“ und „Mias Styling“ getrennt. Außerdem zählen wir,
            wenn du aus einer abgeschlossenen Probe über „Zum Kurs“ zum
            Preisbereich gelangst.
          </li>
          <li>
            Wir messen, ob sich die Buchung nach einem Klick auf einen
            Buchungslink öffnet, ob du die Teilnehmerdaten und anschließend die
            Rechnungsdaten erfolgreich bestätigst und ob das
            Stripe-Zahlungsformular einsatzbereit ist.
          </li>
          <li>
            Beim Kontaktformular zählen wir ausschließlich eingegangene Anfragen
            zum Thema „Frage zur Schulung“.
          </li>
        </ul>
        <p>
          Für diese acht Aktionen melden wir jeweils die Art des Ereignisses
          ohne Geldbetrag oder Vorgangskennung. Davon getrennt messen wir zwei
          Zahlungsschritte.
        </p>
        <ul>
          <li>
            Den <strong>Zahlungsstart</strong> erfassen wir einmal pro Vorgang,
            wenn du nach erfolgreicher Prüfung deiner Eingaben die Zahlung bei
            Stripe auslöst. Die Zahlung kann danach noch scheitern.
          </li>
          <li>
            Einen <strong>Kauf</strong> erfassen wir erst, wenn unser Server die
            erfolgreiche Zahlung bestätigt hat und dein Browser diese
            Bestätigung erhält.
          </li>
        </ul>
        <p>
          Nur für diese beiden Zahlungsschritte erhält Google den Nettobetrag
          nach Abzug etwaiger Rabatte und die jeweilige Währung. Um
          Doppelzählungen zu vermeiden, übermitteln wir beim Zahlungsstart eine
          pseudonyme Vorgangskennung und beim Kauf eine pseudonyme
          Bestellkennung. Antworten in Übungen, Nachrichten, Namen,
          E-Mail-Adressen, Rechnungsanschriften, Rabattcodes, Stripe-Kennungen
          und Angaben zu deinem Zahlungsmittel übermitteln wir bei keiner dieser
          Messungen.
        </p>
        <p>
          Die Verarbeitung und der Zugriff auf optionale Speicherungen beginnen
          ausschließlich nach deiner Einwilligung gemäß Art. 6 Abs. 1 Buchst. a
          DSGVO und § 25 Abs. 1 TDDDG. Personalisierte Werbung, Remarketing und
          Google-Signale bleiben in unserer Einbindung deaktiviert. Google kann
          dennoch technische Nutzungs-, Geräte-, Browser-, Referrer- und
          Anzeigenklickdaten verarbeiten und Daten in Drittländer übermitteln.
          Hierfür gelten die von Google eingesetzten Garantien. Weitere
          Informationen findest du in den{" "}
          <a href="https://policies.google.com/privacy">
            Datenschutzhinweisen von Google
          </a>
          . Du kannst die Einwilligung unter{" "}
          <a href="/cookie-einstellungen">Cookie-Einstellungen</a> jederzeit mit
          Wirkung für die Zukunft widerrufen.
        </p>
      </section>

      <section id="cookie-einstellungen" className="scroll-mt-28">
        <h2>13. Cookies und vergleichbare Speicherungen</h2>
        <p>
          Die folgenden Speicherungen dienen notwendigen Funktionen oder der von
          dir gewählten Erfolgsmessung. Über Statistik und Google Ads
          entscheidest du getrennt. Vercel Web Analytics selbst setzt keine
          Drittanbieter-Cookies.
        </p>
        <ul>
          <li>
            <strong>swv_consent</strong> (eigene Domain): speichert Version und
            Auswahl für Statistik und Conversion-Messung für 180 Tage;
            notwendig, damit die Auswahl umgesetzt und nicht bei jedem Aufruf
            erneut abgefragt wird.
          </li>
          <li>
            <strong>swv_consent_id</strong> (eigene Domain, HttpOnly): zufällige
            Kennung zum Nachweis der Auswahl für 400 Tage; enthält keine
            Klardaten.
          </li>
          <li>
            <strong>Supabase-Sitzungscookies (sb-…-auth-token)</strong>:
            Zugangs- und Erneuerungstoken für die Anmeldung. Sie werden erst
            nach erfolgreicher Zahlung oder einer aktiven Anmeldung gesetzt und
            von Supabase entsprechend der gültigen Sitzung erneuert. Sie enden
            bei Abmeldung, sicherheitsbedingter Beendigung oder Ablauf der
            serverseitigen Sitzung.
          </li>
          <li>
            <strong>swv_checkout_intent</strong> (eigene Domain, HttpOnly):
            bindet den Browser an den vorbereiteten Checkout und ermöglicht nach
            bestätigter Zahlung die sichere einmalige Anmeldung. Er verfällt mit
            dem Checkout, spätestens nach 48 Stunden, oder wird nach Verbrauch
            gelöscht.
          </li>
          <li>
            <strong>swv-recovery-verification</strong> (eigene Domain,
            HttpOnly): einmaliger Nachweis zum sicheren Setzen eines neuen
            Passworts nach einer bestätigten Wiederherstellungs-E-Mail; Laufzeit
            zehn Minuten.
          </li>
          <li>
            Für die <strong>Statistik</strong> merken wir uns bis zum Ende der
            Sitzung im Tab (<strong>sessionStorage</strong>) den Einstieg, die
            genutzten Probelektionen, die Herkunft des Buchungsklicks und die
            erreichten Schritte. Dafür verwenden wir feste Kategorien ohne
            persönliche Kennung.
          </li>
          <li>
            Für <strong>Google Ads</strong> merken wir uns im sessionStorage bis
            zum Ende der Sitzung im Tab, welche der acht Aktionen ohne
            Geldbetrag wir bereits gemeldet haben. Das verhindert, dass zum
            Beispiel ein erneutes Laden des Zahlungsformulars mehrfach zählt.
          </li>
          <li>
            Um einen Klick dem erreichten Angebot oder der geöffneten Buchung
            zuzuordnen, merken wir uns je nach deiner Auswahl den angeklickten
            Link als Kategorie im Arbeitsspeicher. Dieser Vermerk gilt einmalig
            für höchstens 15 Sekunden.
          </li>
          <li>
            Google kann nach Einwilligung Informationen zu Anzeigenklicks zur
            Zuordnung von Aktionen auf unserer Domain speichern. Dafür kommen{" "}
            <a href="https://policies.google.com/technologies/cookies?hl=de">
              Cookies mit dem Präfix _gcl_
            </a>{" "}
            (laut Google 90 Tage) und der lokale Browserspeicher (
            <strong>_gcl_ls</strong>) infrage. Lokale Einträge können über das
            Schließen des Tabs hinaus bestehen bleiben, bis sie vom Dienst oder
            durch Löschen der Websitedaten entfernt werden.
          </li>
          <li>
            Um Doppelzählungen bei Google Ads zu vermeiden, speichern wir mit
            deiner Einwilligung die Kennungen bereits gemeldeter Zahlungsstarts
            bis zum Ende der Sitzung im Tab (sessionStorage). Die Kennungen
            gemeldeter Käufe bleiben im lokalen Browserspeicher (
            <strong>localStorage</strong>), bis du deine Einwilligung widerrufst
            oder die Websitedaten löschst.
          </li>
        </ul>
        <p>
          Nur für ausstehende Meldungen über Zahlungsstart und Kauf speichern
          wir im jeweiligen Browserspeicher die pseudonyme Kennung, den
          Nettobetrag, die Währung und den Zeitpunkt. Nur solange deine
          Einwilligung gilt, versuchen wir die Übermittlung erneut. Für den
          Zahlungsstart ist das bis zum Ende der Sitzung und höchstens 48
          Stunden lang möglich, für einen Kauf bis zu 90 Tage. Abgelaufene
          Meldungen löschen wir bei der nächsten Prüfung.
        </p>
        <p>
          Bei Widerruf, Ablauf oder Wechsel der Einwilligungsversion beenden wir
          die betreffende Messung und löschen bei der Prüfung die dafür
          zugänglichen Einträge. Das gilt auch für ausstehende Meldungen. Wir
          melden frühere Probelektionen, Wechsel zum Angebot, Buchungsschritte
          vor dem Zahlungsstart und Kursanfragen bei einer späteren Zustimmung
          nicht nach.
        </p>
        <p>
          Im aktiv geöffneten Zahlungsschritt kann Stripe notwendige
          Betrugspräventions- und Zahlungsspeicherungen setzen, insbesondere
          <strong> __stripe_mid</strong> (bis zu ein Jahr),
          <strong> __stripe_sid</strong> (etwa 30 Minuten) und
          <strong> m</strong> (bis zu zwei Jahre) sowie je nach Zahlungsart
          weitere notwendige Stripe-/Link- oder 3-D-Secure-Speicherungen. Diese
          werden von Stripe gesteuert. Die aktuelle Liste findest du in den{" "}
          <a href="https://stripe.com/cookie-settings">
            Cookie-Einstellungen von Stripe
          </a>
          .
        </p>
        <p>
          Notwendige Speicherungen beruhen auf § 25 Abs. 2 Nr. 2 TDDDG. Die
          anschließende Datenverarbeitung beruht auf den jeweils oben genannten
          Rechtsgrundlagen. Für die optionalen Speicherungen zur Statistik und
          zur Google-Ads-Messung benötigen wir jeweils deine Einwilligung.
          Remarketing-, personalisierte Werbe- und Social-Media-Pixel sind nicht
          eingebunden.
        </p>
      </section>

      <section>
        <h2>14. Empfänger und internationale Übermittlungen</h2>
        <p>
          Wir nutzen Vercel für Hosting, Supabase für Authentifizierung,
          Datenbank und Speicher, Stripe für Zahlung und Rechnung, Cloudflare
          für Videoauslieferung und Resend für transaktionale E-Mails. Mit
          deiner jeweiligen Einwilligung erhält Vercel Daten für die
          Webstatistik und Google für die Conversion-Messung. Behörden,
          Gerichte, Steuerberatung oder Rechtsberatung erhalten Daten nur,
          soweit eine Verpflichtung oder ein konkreter Bedarf besteht.
        </p>
        <p>
          Soweit ein Dienstleister Auftragsverarbeiter ist, erfolgt die
          Verarbeitung auf Grundlage eines Vertrags nach Art. 28 DSGVO. Bei
          Drittlandübermittlungen werden – je nach Empfänger und aktueller
          Zertifizierung – Angemessenheitsbeschlüsse, einschließlich des
          EU-US-Datenschutzrahmens, und/oder EU-Standardvertragsklauseln mit
          ergänzenden Maßnahmen eingesetzt. Die jeweiligen
          Unterauftragnehmerlisten der Anbieter können sich ändern.
        </p>
      </section>

      <section>
        <h2>15. Speicherdauer</h2>
        <ul>
          <li>
            Abgebrochene, fehlgeschlagene oder abgelaufene Checkout-Daten werden
            nicht für eine Kontoanlage genutzt. Vorläufige Stripe-Kundendaten
            werden bei einem bestätigten manuellen Abbruch möglichst sofort
            gelöscht. Bei Ablauf oder einem fehlgeschlagenen Checkout bereinigt
            ein geschützter Wiederholungslauf den vorläufigen Stripe-Kunden nach
            erneuter Prüfung des Stripe-Zahlungsstatus und immer vor der lokalen
            Löschung. Der lokale Checkout-Vorgang wird 30 Tage nach Ablauf
            automatisiert gelöscht; damit wird auch ein nur für diesen Vorgang
            gespeicherter Passwort-Hash gelöscht. Bei erfolgreicher Kontoanlage
            wird dieser Hash bereits im Rahmen der Freischaltung aus dem
            Checkout-Vorgang entfernt. Stripe kann davon unabhängig Daten weiter
            speichern, soweit Stripe sie in eigener Verantwortlichkeit für
            gesetzliche Pflichten, Sicherheit oder Betrugsabwehr benötigt.
            Bezahlte Bestellnachweise sind hiervon ausgenommen.
          </li>
          <li>
            Konto-, Kurs-, Fortschritts- und Zertifikatsdaten werden wegen des
            vertraglich unbefristeten Kurszugangs grundsätzlich für die Dauer
            des Kontos und Vertragsverhältnisses gespeichert. Gesetzliche
            Löschungsansprüche bleiben unberührt.
          </li>
          <li>
            Rechnungen und Buchungsbelege werden regelmäßig acht Jahre ab Ende
            des maßgeblichen Kalenderjahres aufbewahrt (§ 14b UStG, § 147 AO),
            bei im Einzelfall längeren gesetzlichen Fristen entsprechend länger.
          </li>
          <li>
            Kontakt- und Supportdaten werden gelöscht, wenn das Anliegen
            erledigt ist und keine Vertrags-, Nachweis- oder
            Verjährungsinteressen entgegenstehen.
          </li>
          <li>
            Sicherheits-, Admin- und Webhook-Protokolle werden nur so lange
            aufbewahrt, wie sie für Nachvollziehbarkeit, Missbrauchsabwehr und
            gesetzliche Nachweise erforderlich sind.
          </li>
          <li>
            Einwilligungsnachweise werden für die Dauer ihrer Gültigkeit und
            danach so lange gespeichert, wie der Nachweis einer wirksamen
            Auswahl erforderlich sein kann.
          </li>
          <li>
            Conversion-Daten werden bei Google entsprechend der
            Google-Ads-Kontoeinstellungen und gesetzlichen Pflichten
            gespeichert. Die technische Bestellkennung bleibt bei uns als Teil
            des notwendigen Bestellnachweises erhalten.
          </li>
          <li>
            Historische Nachweise elektronischer Widerrufe bleiben unverändert
            gespeichert, solange sie für Rückabwicklung, gesetzliche
            Dokumentation oder die Geltendmachung, Ausübung oder Verteidigung
            von Ansprüchen erforderlich sind.
          </li>
        </ul>
        <p>
          Anstelle einer Löschung kann eine Sperrung treten, wenn Daten nur noch
          zur Erfüllung zwingender Aufbewahrungs- oder Nachweispflichten
          verarbeitet werden dürfen.
        </p>
      </section>

      <section>
        <h2>16. Sicherheit und Zugriffsprotokolle</h2>
        <p>
          Wir verwenden rollenbasierte Zugriffe, Zeilenberechtigungen in der
          Datenbank, verschlüsselte Übertragung, kurzlebige Videozugriffe,
          signaturgeprüfte Stripe-Webhooks, Rate-Limits und Protokolle für
          besonders schutzbedürftige Aktionen. Normale Teilnehmerkonten erhalten
          keine Adminrolle und sehen keine Adminnavigation. Protokolle enthalten
          keine Klartextpasswörter oder vollständigen Zahlungsdaten.
        </p>
      </section>

      <section>
        <h2>17. Deine Rechte</h2>
        <p>
          Bei Vorliegen der gesetzlichen Voraussetzungen hast du das Recht auf
          Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17),
          Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20) sowie
          Widerspruch (Art. 21). Eine Einwilligung kannst du jederzeit für die
          Zukunft widerrufen. Die Rechtmäßigkeit der Verarbeitung bis zum
          Widerruf bleibt unberührt.
        </p>
        <p>
          Für Anfragen nutze bitte die Kontaktdaten in Abschnitt 1 oder – nach
          Anmeldung – die Datenschutzfunktionen im Profil. Zum Schutz deiner
          Daten kann ein angemessener Identitätsnachweis erforderlich sein.
        </p>
      </section>

      <section>
        <h2>18. Widerspruch gegen berechtigte Interessen</h2>
        <p>
          Soweit eine Verarbeitung auf Art. 6 Abs. 1 Buchst. f DSGVO beruht,
          kannst du aus Gründen, die sich aus deiner besonderen Situation
          ergeben, jederzeit widersprechen. Wir verarbeiten die betroffenen
          Daten dann nicht weiter, sofern keine zwingenden schutzwürdigen Gründe
          oder die Geltendmachung, Ausübung oder Verteidigung von
          Rechtsansprüchen überwiegen.
        </p>
      </section>

      <section>
        <h2>19. Automatisierte Entscheidungen</h2>
        <p>
          Wissenstests werden regelbasiert anhand der abgegebenen Antworten
          ausgewertet und steuern den Lernpfad. Diese Auswertung hat keine
          rechtliche oder ähnlich erhebliche Wirkung im Sinne von Art. 22 DSGVO.
          Eine darüber hinausgehende ausschließlich automatisierte
          Entscheidungsfindung oder Profiling findet nicht statt.
        </p>
      </section>

      <section>
        <h2>20. Beschwerderecht</h2>
        <p>
          Du kannst dich nach Art. 77 DSGVO bei einer
          Datenschutzaufsichtsbehörde beschweren. Für Verantwortliche in
          Niedersachsen ist insbesondere der Landesbeauftragte für den
          Datenschutz Niedersachsen, Prinzenstraße 5, 30159 Hannover, zuständig.
          Das{" "}
          <a href="https://www.lfd.niedersachsen.de/beschwerde">
            Online-Beschwerdeformular
          </a>{" "}
          ist auf der Website der Behörde verfügbar.
        </p>
      </section>

      <section>
        <h2>21. Stand und Änderungen</h2>
        <p>
          Diese Fassung vom 22. Dezember 2026 aktualisieren wir, wenn sich
          Funktionen, Anbieter oder Rechtsgrundlagen wesentlich ändern. Eine
          neue optionale Verarbeitung wird nicht ohne die erforderliche erneute
          Einwilligung gestartet.
        </p>
      </section>
    </LegalDocument>
  );
}
