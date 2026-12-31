# Architektur

## Vertrauensgrenzen

Der Browser ist grundsätzlich nicht vertrauenswürdig. Er erhält veröffentlichte Quizfragen ohne Lösungsschlüssel, die Übungen mit Lösungshilfen für unmittelbares Feedback, kurzlebige Video-Playback-Tokens und Daten der eigenen angemeldeten Person. Der Server entscheidet über die folgenden Schritte.

- aktuelle Produkt- und Preisdaten aus Stripe
- Authentifizierung, Rollen- und Enrollment-Prüfung
- Freischaltung nach signaturgeprüftem Zahlungsereignis
- Bestätigung der erreichten Videoposition und Prüfung der Praxisaufgaben
- Quizbewertung und nächste freigeschaltete Lektion
- Kursabschluss, Zertifikatsausstellung und E-Mail-Ereignisse
- Adminberechtigungen und Audit-Protokollierung

## Ablauf vom Kauf bis zum Zugang

1. Der Browser legt nur einen service-role-geschützten `checkout_intent` an. Ein zufälliges HttpOnly-Cookie bindet ihn an denselben Browser. Bei einer neuen Adresse genügen Vorname, Nachname und E-Mail. Der Server erzeugt ein zufälliges Startpasswort und behält nur den bcrypt-Hash. Eine Gastbuchung lässt sich ohne Passwort ausschließlich mit dem zugehörigen Browser-Cookie fortsetzen. Ältere Clients können weiterhin ein selbst gewähltes Passwort übermitteln. Bei einer bereits vorhandenen Adresse ist eine passende angemeldete Supabase-Sitzung Pflicht. Dabei entstehen weder neuer Auth-User noch Order oder Enrollment.
2. Der Server liest die einzige `STRIPE_PRICE_ID`, bindet den Rechnungs- und Consent-Snapshot unveränderlich an den Intent und erstellt eine Checkout Session mit `mode: payment`, `ui_mode: elements` und Post-Purchase-Rechnung. Je E-Mail/Kurs kann höchstens ein Intent gleichzeitig eine zahlbare Session besitzen.
3. Stripe.js rendert ausschließlich das Payment Element. Nur der eindeutig beschriftete eigene Button „Zahlungspflichtig bestellen“ löst `confirm` aus; Zahlungsdaten berühren den eigenen Server nicht.
4. Die Rückkehrseite fragt nur den cookie-gebundenen Zustand ab. Sie darf selbst keine Zahlung behaupten und wartet auf den Webhook.
5. Ein signaturgeprüfter Webhook lädt Session, Payment Intent und Customer erneut bei Stripe. Er validiert `payment_status=paid`, Status, Price, Menge, Betrag, Währung, Customer, die vor Stripe autorisierte Identität, finale Rechnungsanschrift und den unveränderlichen Fingerprint.
6. Erst nachdem diese Paid-Evidenz atomar gespeichert ist, bleibt ein vorab authentifiziertes Konto gebunden oder ein neues Auth-Konto wird mit dem gespeicherten Passwort-Hash erstellt. Ein fremdes, zwischenzeitlich unter derselben E-Mail entstandenes Konto wird nie übernommen. Dieselbe Transaktion erzeugt die bezahlte Order, den Consent-Nachweis und genau ein aktives Enrollment; anschließend wird der temporäre Passwort-Hash gelöscht.
7. Für ein durch diesen Checkout neu erstelltes Konto erzeugt ein zweiphasiger Browser-Handshake anschließend sichere Supabase-Cookies und quittiert sie in einem zweiten cookie-gebundenen Aufruf. Bei Bestandskonten bleibt die vor Stripe geprüfte Sitzung maßgeblich. Erst dann wird der Bootstrap einmalig verbraucht und zum Dashboard weitergeleitet. Neue Konten erhalten dort eine freiwillige Option zur Passwortvergabe über den bestehenden E-Mail-Nachweis. Die Buchungsbestätigung verweist nur auf das Anforderungsformular. Sie enthält keinen persönlichen Anmeldelink.
8. Doppelte Webhooks, parallele Sessions, Rechnungsereignisse und E-Mails werden durch Advisory Locks, Leases, Unique Constraints und Event Keys abgefangen.

Der historische Order-first-POST ist mit HTTP 410 stillgelegt. Nur GET-Status und Webhook-Verarbeitung bleiben erhalten, damit bereits vor dem Wechsel geöffnete Stripe Sessions sicher auslaufen können. Refunds oder Disputes einer Bestellung dürfen einen weiterhin bezahlten alternativen Zugangsbeleg nicht aufheben.

## Lernlogik

### Video und Praxis

`lesson_progress.watched_seconds` speichert den höchsten erreichten Abspielpunkt. Vorspulen bleibt erlaubt. Neue Videos starten bei null. Angefangene Videos setzen an der gespeicherten Stelle fort. Die Datenbank bestätigt das Erreichen der Videogrenze (standardmäßig 90 %). Dann öffnet sich die interaktive Übung.

Die Kursverwaltung kann die Lektionsreihenfolge ändern. Darum wählt die Anwendung die Übung anhand des ursprünglichen Lektions-Slugs aus. Der Browser erhält Lösungshilfen für den Übungsmodus. `POST /api/practice/[lessonId]` prüft die Sitzung, den Kurszugang, die Freischaltung und die vollständige Lösungsfolge erneut auf dem Server. Die Funktion `record_lesson_practice` prüft den aktuellen Videonachweis unter derselben Transaktionssperre wie die Quizabgabe. Sie speichert einmalig den Zeitpunkt in `lesson_progress.practice_completed_at`. Einzelantworten werden für die Übung nicht aufbewahrt. Der Kontodatenexport enthält den Zeitpunkt.

### Einführung und Bestandsschutz

Die Migration `20261218112748_lesson_practice.sql` muss vor der neuen App-Version im vorgesehenen Projekt eingespielt werden. Die bestehende Leseberechtigung mit RLS gilt auch für das neue Feld. Nur der Dienstzugang darf die Speicherfunktion aufrufen. Der Quizstart und ein Trigger in der Abgabetransaktion prüfen die Übungen. Wer beim Wechsel einen noch offenen Test hat, lädt die Lektion neu und schließt zunächst die Übungen ab.

Bestehende Quizabschlüsse und importierte Abschlüsse bleiben gültig. Die Migration trägt für diese Personen keine fiktiven Übungsdaten ein. Nach einem Versionswechsel setzt der erste Videofortschritt den Übungsnachweis zurück. Ein belegter Kursabschluss öffnet den Kurs weiterhin zur schreibgeschützten Wiederholung. Auch die Admin-Vorschau speichert keine Lerndaten.

### Wissenstest

Beim Quizstart erhält der Browser Fragen und zufällig sortierte Optionen, aber weder `is_correct` noch einen Lösungsschlüssel. Die Abgabe akzeptiert exakt eine bekannte Option je Frage, bewertet mit einem privilegierten Serverclient und speichert einen unveränderlichen Versuchssnapshot. Vier oder fünf richtige Antworten schließen die Lektion ab.

## Zertifikate

Beim siebten bestandenen Quiz prüft eine atomare Datenbankfunktion alle sieben Lektionen derselben aktuellen Kursversion und speichert einen unveränderlichen `course_completion_snapshot`. Dieser Abschlussbeleg bleibt maßgeblich, auch wenn danach eine neue Kursversion veröffentlicht wird. Er erzeugt noch kein Zertifikat: Die Teilnehmerin muss den gedruckten Vor- und Nachnamen zuerst ausdrücklich bestätigen. Die unveränderliche Bestätigung ist an Snapshot, Kursversion und Profilidentität gebunden; erst danach darf genau eine Zertifikatszeile angelegt werden. Technisch fehlgeschlagene Erstellungsversuche verwenden dieselbe Zeile idempotent weiter. Finalisierte Zertifikatsinhalte bleiben unveränderlich. Legacy-Zertifikate laufen getrennt über eine auditierte manuelle Evidenzprüfung und besitzen absichtlich keinen automatisch erzeugten Snapshot.

Neue Zertifikate werden als einseitige A4-Querformat-PDFs mit Vektorgrafiken und eingebetteten Schriftteilen erzeugt. Die gesicherte Vorschau berechnet den Namensumbruch mit denselben Schriftmetriken. Cormorant Garamond steht unter der SIL Open Font License in `public/brand/certificate/OFL.txt`. Die Liniengrafik, das Kurslogo und der QR-Code stammen aus dem PDF-Generator. Die optionale Unterschrift erscheint nur mit konfigurierter Bilddatei. Die öffentliche Musteransicht enthält fiktive Daten und verweist lediglich auf die allgemeine Prüfseite. Bereits erstellte Dateien behalten ihr ursprüngliches Layout.

PDF, SHA-256-Hash, zufällige Zertifikatsnummer und privater Storage-Key werden gespeichert. Öffentliche Prüfungen geben standardmäßig nur Status, Kurs, Nummer, Datum und optional freigegebene Initialen aus.

## Caching

- personalisierte, Auth-, Checkout-, Video- und API-Antworten: `no-store`
- Playback-Tokens: niemals zwischen Nutzerinnen cachen
- Stripe-Katalog: kurzlebiges serverseitiges Revalidieren ist möglich; Fehler dürfen keinen alten Fantasiepreis erzeugen
- öffentliche Marketinginhalte: statisch oder serverseitig renderbar

## Dienstverantwortung

| Bereich            | System                    | Gespeichert                                                                |
| ------------------ | ------------------------- | -------------------------------------------------------------------------- |
| Identität/Passwort | Supabase Auth             | Passwort-Hash beim Provider, keine Klartextpasswörter                      |
| Fachdaten          | Supabase PostgreSQL       | Profil, Bestellung, Fortschritt, Versuche, Zertifikatsmetadaten            |
| Zahlung/Rechnung   | Stripe                    | Zahlungsdaten, genau ein Customer je Konto, Payment, Invoice               |
| Video              | Cloudflare Stream         | private Videos, Untertitel, signierte Playback-Ausgabe                     |
| E-Mail             | Resend                    | Versandmetadaten; eigener Versandstatus zusätzlich minimiert protokolliert |
| Zertifikatsdatei   | privater Supabase Storage | PDF; Zugriff nur authentifiziert oder kurzlebig signiert                   |
