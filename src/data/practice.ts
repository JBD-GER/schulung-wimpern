// The public curriculum only renders the titles. The protected lesson passes
// just its own guided exercises to the player. Quiz keys stay separate.
type TaskBase = {
  title: string;
  prompt: string;
  hint: string;
  lesson: string;
  solution: number[];
};

export type PracticeTask = TaskBase &
  (
    | { kind: "choice" | "select" | "order"; options: string[] }
    | { kind: "map"; start: number[] }
    | { kind: "isolate"; occupied: number[] }
    | { kind: "angle"; target: number }
    | { kind: "climate" }
    | { kind: "gap" }
    | {
        kind: "chat";
        messages: {
          text: string;
          replies: { text: string; hint?: string }[];
        }[];
        closing: string;
      }
    | { kind: "application" }
    | { kind: "match"; terms: string[]; descriptions: string[] }
    | {
        kind: "sort";
        variant: "client" | "product";
        bins: [string, string];
        cards: string[];
      }
  );

export interface Practice {
  title: string;
  tasks: PracticeTask[];
}

const practices: Practice[] = [
  {
    title: "Lena im Wimpernstudio",
    tasks: [
      {
        kind: "order",
        title: "Das Vorgespräch führen",
        prompt:
          "Lena kommt mit ihrer Schwester zum ersten Mal in dein Wimpernstudio. Über ihr letztes Set möchte sie allein mit dir sprechen. Wie gehst du der Reihe nach vor?",
        options: [
          "Den vereinbarten Look in Lenas Kundinnenkarte eintragen",
          "Mit Lena allein in den freien Behandlungsraum gehen",
          "Nach ihren Wünschen und bisherigen Erfahrungen mit Extensions fragen",
          "Passende Looks erklären und mit Lena einen auswählen",
        ],
        solution: [1, 2, 3, 0],
        hint: "Sorge zuerst für Ruhe und Privatsphäre. Was musst du von Lena wissen, bevor du ihr einen Look vorschlägst?",
        lesson:
          "Lena konnte unter vier Augen erzählen, was ihr wichtig ist. Gemeinsam habt ihr den Look ausgewählt und festgehalten.",
      },
      {
        kind: "select",
        title: "Das Styling dokumentieren",
        prompt:
          "Lena möchte beim Auffüllen denselben Look. Welche zwei Angaben brauchst du dafür im Feld „Wimpern-Styling“ ihrer Kundinnenkarte?",
        options: [
          "Länge der Extensions in jeder Zone",
          "Lenas bevorzugte Terminzeit",
          "Biegung und Stärke der Extensions",
          "Lenas Telefonnummer",
        ],
        solution: [0, 2],
        hint: "Welche Angaben zeigen dir, welche Wimpern du wo gesetzt hast?",
        lesson:
          "Die Längen pro Zone ergeben dein Mapping. Ergänzt um Biegung und Stärke hilft es dir, Lenas Set beim Auffüllen nachzuarbeiten.",
      },
      {
        kind: "choice",
        title: "Die Kundinnenkarte sicher weglegen",
        prompt:
          "Lena hat das Studio verlassen. Ihre Karte liegt noch neben der Behandlungsliege. Wo bewahrst du sie auf, bevor du die nächste Kundin hereinbittest?",
        options: [
          "Umgedreht auf dem Beistelltisch neben der Liege",
          "Im verschlossenen Karteischrank des Studios",
          "Im offenen Ablagefach am Empfang",
        ],
        solution: [1],
        hint: "An welchem Platz können andere Kundinnen die Karte weder lesen noch an sich nehmen?",
        lesson:
          "Du hast die Karte vor dem Kundinnenwechsel weggeschlossen. So bleiben Lenas Kontaktdaten und deine Behandlungsnotizen geschützt.",
      },
      {
        kind: "sort",
        title: "Beim Auffüllen diskret bleiben",
        prompt:
          "Lena kommt zum Auffüllen. Am Empfang warten weitere Kundinnen. Was kannst du dort allgemein erklären und was besprichst du mit Lena unter vier Augen?",
        cards: [
          "Lenas Rückmeldung zur Haltbarkeit ihres letzten Sets",
          "Den regulären Preis für das Auffüllen eines 1:1-Sets",
          "Den üblichen Ablauf eines Auffülltermins",
          "Lenas neue Telefonnummer für die Terminerinnerung",
        ],
        variant: "client",
        bins: ["Am Empfang", "Unter vier Augen"],
        hint: "Gilt die Information für alle Kundinnen oder geht es um Lenas persönliche Daten und Erfahrungen?",
        lesson:
          "Preis und Ablauf kannst du am Empfang erklären. Für Lenas Erfahrungen mit ihrem Set und den Abgleich ihrer Nummer gehst du mit ihr in den Behandlungsraum.",
        solution: [1, 0, 0, 1],
      },
    ],
  },
  {
    title: "Dein erstes 1:1-Set",
    tasks: [
      {
        kind: "map",
        title: "Den Blick öffnen",
        prompt:
          "Nora möchte die Mitte betonen. Plane fünf Zonen. Beginne innen mit Stufe 1, steigere dich bis zur Mitte um jeweils eine Stufe und spiegle den Verlauf nach außen.",
        start: [1, 1, 1, 1, 1],
        solution: [1, 2, 3, 2, 1],
        hint: "Die Spitze liegt direkt über der Pupille. Beide Nachbarzonen liegen genau eine Stufe darunter.",
        lesson:
          "Die kürzeren Ränder lenken den Blick auf die längeren Wimpern in der Mitte. Die Stufen zeigen nur die Form, keine konkreten Millimeterwerte.",
      },
      {
        kind: "isolate",
        title: "Eine Naturwimper isolieren",
        prompt:
          "Einzelne Extensions sind schon gesetzt. Isoliere die einzige freie Naturwimper zwischen zwei bereits verlängerten Wimpern.",
        occupied: [1, 3],
        solution: [2],
        hint: "Die tiefschwarzen Spitzen zeigen Extensions. Suche die kurze Wimper zwischen den beiden langen.",
        lesson:
          "Eine freie Naturwimper ist isoliert. Bei der 1:1-Technik trägt sie eine einzelne Extension, die Nachbarwimpern bleiben getrennt.",
      },
      {
        kind: "angle",
        title: "Die Extension ausrichten",
        prompt:
          "Führe die goldene Extension entlang der gestrichelten Linie. Passe ihre Richtung so an, dass sie mit der Modellwimper übereinstimmt.",
        target: 10,
        solution: [10],
        hint: "Orientiere dich am Ansatz und an der Richtung der gestrichelten Linie. Hier neigt sich das Modell leicht nach rechts.",
        lesson:
          "Die Extension folgt der geplanten Richtung. Übe das Isolieren und Ausrichten anschließend mit Pinzetten am Übungsmodell.",
      },
      {
        kind: "application",
        title: "Eine Wimper setzen",
        prompt:
          "Du arbeitest am vorbereiteten Übungsstreifen. Isoliere die freie Modellwimper und setze eine einzelne Extension. Prüfe am Ende die Trennung.",
        hint: "Beginne mit der Isolierpinzette. Halte die Nachbarwimpern frei, bis die Verbindung am Modell hält.",
        lesson:
          "Du hast die Wimper isoliert, eine Extension aufgenommen, ihre Basis in Kleber getaucht, sie am Schaft angesetzt und nach dem Lösen der Pinzetten die Trennung geprüft.",
        solution: [1, 2, 3, 4, 5, 6],
      },
    ],
  },
  {
    title: "Emmas Pflegeroutine",
    tasks: [
      {
        kind: "select",
        title: "Die Pflegetasche packen",
        prompt:
          "Emma möchte ihre Extensions reinigen und ordnen. Packe die zwei passenden Helfer ein.",
        options: [
          "Wimpernzange",
          "Für Extensions geeigneter Reiniger",
          "Fusselnde Wattepads",
          "Sauberes Wimpernbürstchen",
        ],
        solution: [1, 3],
        hint: "Achte auf die Produkteignung und darauf, dass keine losen Fasern an den Wimpern hängen bleiben.",
        lesson:
          "Emma kann ihre Wimpern mit dem passenden Produkt reinigen und die trockenen Härchen sanft bürsten.",
      },
      {
        kind: "order",
        title: "Die Pflegekarte sortieren",
        prompt:
          "Stelle Emmas Routine für ein abspülbares Wimpernshampoo zusammen. Laut Etikett wird es auf den feuchten Wimpern angewendet.",
        options: [
          "Rückstände mit Wasser abspülen",
          "Wimpern anfeuchten",
          "Die trockenen Härchen vorsichtig bürsten",
          "Shampoo nach Produktanleitung anwenden",
          "Ohne Reiben trocknen lassen",
        ],
        solution: [1, 3, 0, 4, 2],
        hint: "Beachte das Etikett. Nach der Reinigung zuerst abspülen und vollständig trocknen lassen.",
        lesson:
          "Du hast die Schritte an das Produkt angepasst und das Bürsten ans Ende gesetzt.",
      },
      {
        kind: "choice",
        title: "Auf eine Rückfrage antworten",
        prompt:
          "„Meine Freundin durfte nach ihrem Termin früher wieder duschen. Welche Wartezeit gilt für mich?“ Was prüfst du zuerst?",
        options: [
          "Die Nachpflegehinweise zum tatsächlich verwendeten Klebesystem",
          "Die Wartezeit der Freundin",
          "Die längste Zeit aus den letzten zehn Terminen",
        ],
        solution: [0],
        hint: "Die beiden Studios können unterschiedliche Produkte verwenden.",
        lesson:
          "Du schaust in Emmas Behandlungsnotiz nach und erklärst ihr die Hinweise des jeweiligen Herstellers.",
      },
      {
        kind: "match",
        title: "Pflegefehler erkennen",
        prompt:
          "Emma zeigt dir drei Dinge aus ihrem Bad. Verbinde jedes mit dem Grund, warum es für die besprochene Pflege ungeeignet ist.",
        terms: ["Fusselndes Pad", "Wimpernzange", "Grobes Handtuch"],
        descriptions: [
          "Reibung beim Abtrocknen",
          "Fasern an Klebestellen",
          "Druck beim Biegen",
        ],
        hint: "Unterscheide lose Fasern, starkes Zusammendrücken und die Bewegung beim Abtrocknen.",
        lesson:
          "Emma weiß, worauf sie bei der Auswahl der Pflegehilfen achten kann.",
        solution: [1, 2, 0],
      },
    ],
  },
  {
    title: "Deinen Arbeitsplatz einrichten",
    tasks: [
      {
        kind: "select",
        title: "Das Pinzettenpaar wählen",
        prompt:
          "Du richtest den Arbeitsplatz für klassische Einzelwimpern ein. Mit welchen zwei Werkzeugen trennst du die Naturwimpern und nimmst eine Extension auf?",
        options: [
          "Applikationspinzette",
          "Wimpernbürstchen",
          "Kleberring",
          "Isolierpinzette",
        ],
        solution: [0, 3],
        hint: "Eine Hand hält die Naturwimper frei, die andere führt die Extension.",
        lesson:
          "Die Isolierpinzette trennt die Nachbarwimpern. Mit der Applikationspinzette nimmst du die einzelne Extension auf.",
      },
      {
        kind: "order",
        title: "Den Wimpernstreifen vorbereiten",
        prompt:
          "Der Look ist abgestimmt. Wie kommst du vom Plan zur beschrifteten Palette mit passender Biegung und Länge?",
        options: [
          "Die geprüften Streifen auf der Palette anordnen",
          "Benötigte Längen und Biegung aus dem Mapping ablesen",
          "Die Positionen auf der bestückten Palette beschriften",
          "Die entsprechenden Packungen prüfen und auswählen",
        ],
        solution: [1, 3, 0, 2],
        hint: "Erst den Plan lesen, dann die Packungen vergleichen. Beschrifte die fertig bestückte Palette.",
        lesson:
          "Die Palette folgt deinem Plan. Du findest die richtige Länge für jede Zone, ohne während des Setzens suchen zu müssen.",
      },
      {
        kind: "choice",
        title: "Den Kleberplatz ergänzen",
        prompt:
          "Die Pinzetten und Einzelwimpern liegen bereit. Womit kannst du einen frischen Klebertropfen griffbereit portionieren?",
        options: [
          "Mit einem Wattepad",
          "Mit der Ablage der Pinzetten",
          "Mit einer geeigneten Kleberunterlage",
        ],
        solution: [2],
        hint: "Suche nach einer Unterlage, die für diesen Zweck vorgesehen ist.",
        lesson:
          "Ein geeigneter Kleberträger hat einen eigenen Platz. Zur Verwendung beachtest du die Produktanleitung.",
      },
      {
        kind: "match",
        title: "Werkzeuge zuordnen",
        prompt:
          "Deine Kollegin bereitet drei Stationen vor. Verbinde jedes Hilfsmittel mit der passenden Aufgabe.",
        terms: ["Hygrometer", "Kleberunterlage", "Bürstchen"],
        descriptions: [
          "Klebertropfen ablegen",
          "Härchen ordnen",
          "Luftfeuchte messen",
        ],
        hint: "Ein Hygrometer gibt dir Auskunft über das Raumklima. Für den Kleber brauchst du einen eigenen Platz.",
        lesson:
          "Die Feuchteanzeige gehört ans Hygrometer, der Tropfen auf die Unterlage und das Bürstchen zum Ordnen der Härchen.",
        solution: [2, 0, 1],
      },
    ],
  },
  {
    title: "Der Produktcheck im Studio",
    tasks: [
      {
        kind: "climate",
        title: "Das Raumklima einstellen",
        prompt:
          "Ein fiktives Produktblatt gibt 20 bis 24 °C und 45 bis 55 % relative Luftfeuchte an. Stelle beide Regler auf die Mitte der jeweiligen Spanne.",
        solution: [22, 50],
        hint: "Die Mitte liegt zwei Grad über der unteren Temperaturgrenze und fünf Prozentpunkte über der unteren Feuchtegrenze.",
        lesson:
          "Beide Anzeigen passen zum Beispielprodukt. Für deinen eigenen Kleber prüfst du immer dessen Datenblatt.",
      },
      {
        kind: "select",
        title: "Zwei Fläschchen aussortieren",
        prompt:
          "Du kontrollierst den Bestand. Stelle die zwei Produkte beiseite, bei denen du die weitere Verwendung erst klären musst.",
        options: [
          "Ungeöffnete Flasche mit unleserlichem Etikett",
          "Korrekt gelagerte, ungeöffnete Flasche innerhalb der Haltbarkeit",
          "Angebrochene Flasche mit überschrittener Nutzungsdauer",
          "Frisch geöffnetes Produkt mit dokumentiertem Öffnungsdatum und passender Lagerung",
        ],
        solution: [0, 2],
        hint: "Kannst du jedes Produkt eindeutig zuordnen und die vom Hersteller angegebene Nutzungsdauer einhalten?",
        lesson:
          "Ein unleserliches Etikett und eine überschrittene Nutzungsdauer sind Gründe, diese Produkte aus der Arbeitsauswahl zu nehmen.",
      },
      {
        kind: "choice",
        title: "Kleber und Remover unterscheiden",
        prompt:
          "In deiner Materialliste fehlt der Eintrag für das kontrollierte Lösen bestehender Extensions. Welches Produkt ordnest du zu?",
        options: [
          "Primer zur Vorbereitung",
          "Passender professioneller Remover",
          "Kleber für Einzelwimpern",
        ],
        solution: [1],
        hint: "Achte auf den Verwendungszweck. Hier geht es um das Lösen einer bestehenden Verbindung.",
        lesson:
          "Du hast den Remover richtig zugeordnet. Die genaue Anwendung richtet sich nach der Anleitung des Herstellers.",
      },
      {
        kind: "sort",
        title: "Messwerte abgleichen",
        prompt:
          "Das fiktive Etikett nennt 20 bis 24 °C und 45 bis 55 % Luftfeuchte. Prüfe jede Messung. Beide Werte müssen einschließlich der Grenzen im Bereich liegen.",
        variant: "product",
        bins: ["Außerhalb", "Im Bereich"],
        cards: ["21 °C · 48 %", "26 °C · 50 %", "20 °C · 55 %", "23 °C · 39 %"],
        solution: [1, 0, 1, 0],
        hint: "Prüfe Temperatur und Luftfeuchte getrennt. Auch die Grenzen 20 °C und 55 % gehören dazu.",
        lesson:
          "Du hast beide Werte kontrolliert. Für Messung zwei ist es zu warm, für Messung vier zu trocken.",
      },
    ],
  },
  {
    title: "Die erste Anfrage im Wimpernstudio",
    tasks: [
      {
        kind: "choice",
        title: "Das Studio vor Ort finden",
        prompt:
          "Nina sucht eine Wimpernstylistin in Bonn. Welcher Eintrag sagt ihr auf einen Blick, was du anbietest, wo du arbeitest und wie sie dich erreicht?",
        options: [
          "„Lash Studio Bonn · Wir lieben schöne Augen.“",
          "„1:1-Wimpernverlängerung in Bonn · Beratung und Ersttermine über den Buchungskalender.“",
          "„Wimpernverlängerung und Refill · Schreib mir für deinen Wunschtermin.“",
        ],
        solution: [1],
        hint: "Nina braucht die Technik, ihren Ort und einen konkreten Weg zum Ersttermin.",
        lesson:
          "Nina erkennt, dass du in ihrer Nähe die gesuchte Technik anbietest. Über den Kalender kann sie direkt eine Beratung anfragen.",
      },
      {
        kind: "select",
        title: "Den Wunsch der Kundin verstehen",
        prompt:
          "Nina fragt nach einem natürlichen Set mit etwas mehr Länge. Welche zwei Fragen helfen dir, das Styling auf ihren Alltag und die gewünschte Wirkung abzustimmen?",
        options: [
          "„Wie betonst du deine Wimpern im Alltag?“",
          "„An welchem Tag hast du mein Studio gefunden?“",
          "„Möchtest du die Mitte oder den äußeren Augenwinkel betonen?“",
          "„Welche Farbe soll die Terminerinnerung haben?“",
        ],
        solution: [0, 2],
        hint: "Finde heraus, woran Nina gewöhnt ist und an welcher Stelle sie sich mehr Länge wünscht.",
        lesson:
          "Du weißt jetzt, was Nina mit natürlich meint. Sie ist wenig Mascara gewohnt und wünscht sich die stärkste Betonung kurz vor dem äußeren Augenwinkel.",
      },
      {
        kind: "map",
        title: "Ninas Wunsch am Auge zeigen",
        prompt:
          "Zeige Nina einen Verlauf mit sanfter Betonung nach außen. Starte innen mit Stufe 1, steigere dich je Zone um eine Stufe bis Zone 4 und gehe am äußeren Rand eine Stufe zurück.",
        start: [1, 2, 3, 2, 1],
        solution: [1, 2, 3, 4, 3],
        hint: "Lege die höchste Stufe eine Zone rechts von der Mitte fest und schließe außen mit Stufe 3 ab.",
        lesson:
          "Die Betonung wandert nach außen. Nina kann vor dem Termin einschätzen, wie sich die Form verändert. Welche Längen sich eignen, klärst du an ihren Naturwimpern.",
      },
      {
        kind: "chat",
        title: "Nina zum Erstgespräch einladen",
        prompt:
          "Nina schreibt dir nach deinem Entwurf. Wähle im Übungschat drei Antworten, die zu ihrem Wunsch passen und ihr den Weg zur ersten Beratung zeigen.",
        messages: [
          {
            text: "Die Form gefällt mir! Ich trage kaum Mascara. Geht das auch ganz dezent?",
            replies: [
              {
                text: "Dann betonen wir am besten die Mitte über der Pupille.",
                hint: "Nina mag die Form deines Entwurfs. Die längsten Wimpern liegen weiter außen.",
              },
              {
                text: "Ja, wir behalten die sanfte Betonung außen bei und geben dir nur etwas mehr Länge.",
              },
              {
                text: "Ich würde dir ein dichtes Volumenset empfehlen.",
                hint: "Nina ist wenig Mascara gewohnt und wünscht sich einen natürlichen Look.",
              },
            ],
          },
          {
            text: "Was bedeutet 1:1 eigentlich? Werden meine Wimpern damit doppelt so voll?",
            replies: [
              {
                text: "Genau, mit 1:1 bekommst du immer doppelt so viel Fülle.",
                hint: "Die Bezeichnung beschreibt die Zuordnung der Härchen. Die Fülle hängt von Ninas Naturwimpern ab.",
              },
              {
                text: "Ich setze einen Fächer aus mehreren Härchen auf jede Naturwimper.",
                hint: "Das wäre eine Volumentechnik. Erkläre Nina, wie viele Extensions bei 1:1 auf eine geeignete Naturwimper kommen.",
              },
              {
                text: "Auf jede geeignete Naturwimper kommt eine Extension. Die Fülle hängt von deinen Wimpern ab.",
              },
            ],
          },
          {
            text: "Ich würde gern erst zur Beratung kommen. Wie mache ich einen Termin aus?",
            replies: [
              {
                text: "Wähle im Buchungskalender die Beratung in Bonn. Dann schauen wir uns deine Naturwimpern an.",
              },
              {
                text: "Buche gleich ein komplettes Set. Alles Weitere klären wir vor Ort.",
                hint: "Nina möchte sich zuerst beraten lassen. Zeige ihr, wo sie genau diesen Termin findet.",
              },
              {
                text: "Wähle im Kalender einen Auffülltermin in Bonn.",
                hint: "Bei Nina gibt es noch kein Set zum Auffüllen. Sie fragt nach einem Erstgespräch.",
              },
            ],
          },
        ],
        closing: "Danke! Dann suche ich mir gleich einen Beratungstermin aus.",
        solution: [1, 2, 0],
        hint: "Greife Ninas Wunsch auf, erkläre die Einzelwimperntechnik und lade sie zur Beratung ein.",
        lesson:
          "Du hast Nina zugehört, die Wirkung der 1:1-Technik erklärt und ihr gezeigt, wie sie eine Beratung in Bonn buchen kann.",
      },
    ],
  },
  {
    title: "Sofias Auffülltermin",
    tasks: [
      {
        kind: "map",
        title: "Den Look anpassen",
        prompt:
          "Sofia mag die mittige Betonung. Beim Auffüllen möchte sie alles eine Stufe dezenter. Kürze jede der fünf Zonen ihres letzten Entwurfs um genau eine Stufe.",
        start: [2, 3, 4, 3, 2],
        solution: [1, 2, 3, 2, 1],
        hint: "Vergleiche jede Zone mit dem Ausgangswert. Der höchste Punkt bleibt in der Mitte auf Stufe 3.",
        lesson:
          "Alle Zonen sind eine Stufe kürzer. Du hast die ursprüngliche Form beibehalten.",
      },
      {
        kind: "gap",
        title: "Die Lücke lokalisieren",
        prompt:
          "Vergleiche das ursprüngliche Styling mit dem aktuellen Bild. Tippe auf die Zone, in der die Wimpern jetzt deutlich kürzer sind.",
        solution: [3],
        hint: "Schau von der Pupille aus Richtung äußerer Augenwinkel. Direkt vor der letzten Zone ist die Kontur unterbrochen.",
        lesson:
          "Du hast die Unterbrechung im äußeren Drittel gefunden. Prüfe die Stelle beim Termin genauer, bevor du über das Auffüllen entscheidest.",
      },
      {
        kind: "isolate",
        title: "Die Lücke finden",
        prompt:
          "Im vergrößerten Ausschnitt siehst du die verbleibenden Extensions. Wähle die einzelne freie Naturwimper in der Lücke zwischen zwei Extensions.",
        occupied: [0, 1, 2, 4],
        solution: [3],
        hint: "Lange schwarze Spitzen sind bereits belegt. Suche im rechten Teil des Ausschnitts nach einer kurzen Wimper.",
        lesson:
          "Du hast die freie Wimper gefunden. Am Modell prüfst du zusätzlich, ob die Naturwimper für die geplante Extension geeignet ist.",
      },
      {
        kind: "angle",
        title: "Den Verlauf abschließen",
        prompt:
          "Diese Modellwimper hat eine andere Richtung als beim ersten Set. Bringe die goldene Extension mit der gestrichelten Zielrichtung zur Deckung.",
        target: -15,
        solution: [-15],
        hint: "Der obere Punkt der Ziellinie liegt links vom Ansatz. Neige die Spitze nach links.",
        lesson:
          "Die Ausrichtung stimmt. Prüfe am Übungsmodell am Ende den Verlauf und ob sich die einzelnen Wimpern frei voneinander bewegen lassen.",
      },
    ],
  },
];

export function getPractice(position: number): Practice {
  const practice = practices[position - 1];
  if (!Number.isInteger(position) || !practice)
    throw new RangeError("Unbekannte Lektion");
  return practice;
}

export const practiceCount = practices.reduce(
  (sum, p) => sum + p.tasks.length,
  0,
);
