# Spezifikation

_Fachliche Vorgabe des Auftraggebers. Übernommen am 23.12.2026 aus dem bisherigen Konzept (abgestimmt am 03./04. und 07.12.2026). Claude ändert sie nur auf ausdrücklichen Wunsch._

## Ziel und Nutzer
Eine riesige, aus einem Startwert generierte Pixelwelt in Draufsicht (Stil klassischer Pixel-RPGs) mit Ortschaften, Biomen und NPCs. Der Nutzer spielt nicht mit, er **beobachtet**, wie NPCs entscheiden, sich erinnern und dazulernen. **Gedächtnis und Lernen sind der Sinn der Simulation.** Die NPCs folgen den Grundideen von [npc-ki](https://github.com/hilderonny/npc-ki), nicht dessen Code oder Formaten.

NPCs verändern die Welt durch ihr Handeln: Sie ernten und fällen, die Natur wächst nach. Später können sie auch bauen. Geburten und Tode gibt es nicht. Weitere Änderungen wünscht sich der Nutzer („Dorf X bekommt eine Schmiede“, „Alma soll neugieriger sein“), Claude setzt sie per Konfiguration oder Code um, der Nutzer lädt neu. Der Spielstand bleibt dabei erhalten.

## Funktionen

### Welt
- Potenziell unbegrenzt, Biome und Dörfer mit Häusern, Brunnen, Straßen und Feldern. Gleicher Startwert ergibt **exakt** gleiche Inhalte; einzelne Dörfer und NPCs lassen sich per Konfiguration überschreiben.
- Immer Tag. Geschlossene App bedeutet Pause, nichts wird hochgerechnet.
- Nur die Umgebung des sichtbaren Bereichs ist live, alles andere ist eingefroren und macht bei Rückkehr weiter.

### Beobachten
- Verschieben per Wischen, drei Zoomstufen über zwei Knöpfe (kein Zwei-Finger-Zoom): Normal, Chunkübersicht, Global (nicht live).
- NPC antippen: Die Kamera folgt, die Detailansicht (im Hochformat in der unteren Bildschirmhälfte, im Querformat rechts in voller Höhe) zeigt Eigenschaften, Bedürfnisse, Erinnerungen und das Gedankenprotokoll in Klartext.
- Dorfschild antippen: Eine Liste zeigt alle Einwohner des Dorfes. Auswählen fokussiert den Einwohner und öffnet seine Detailansicht. Jedes Dorf hat ein Schild.
- Denken: Sprechblase „…“. Sprechen: Dialogleiste unten mit Porträt und Name, nur für sichtbare NPCs, immer nur ein Satz, ein Gespräch nach dem anderen; Lautsprecherblase am Sprecher. Die vollständige Historie steht im Log.

### NPCs
- **Bedürfnisse:** Hunger, Durst, Müdigkeit, Geselligkeit, Ruhe, weitere nach Bedarf. Kein Tagesplan.
- **Entscheiden:** Bewertung aller Handlungen mit gewichtetem Zufall, Ziele mit Mindestdauer. Persönlichkeit beeinflusst Bewertung und Wirkung.
- **Kein Sprachmodell.** Sprache aus Vorlagen mit Varianten, abhängig von Stimmung, Beziehung und Anlass.
- **Keine direkte Kommunikation:** Alles läuft als Ereignis durch die Welt, die Reichweite, Sichtlinie und Lautstärke regelt.
- **Lärm:** Durcheinanderreden ist gewollt. Lärm stört Ruhe und Verstehen; NPCs können weggehen, zur Ruhe mahnen, lauter reden oder abwarten. Was hilft, sollen sie lernen; ob sie sich koordinieren, soll sich zeigen und nicht vorgegeben sein.

### Nahrung und Entdeckungen (Schwäche und Entdeckungen noch nicht gebaut)
Entschieden am 24.12.2026 ([0038](decisions/0038-food-and-discoveries.md)):
- **Nahrung** wächst auf Feldern, an Büschen und als Kräuter. Geerntetes ist weg und wächst langsam nach. Feste Feldarbeit gibt es nicht; Tätigkeiten entstehen aus einem Bedarf.
- **Inventar** nach Plätzen: Zwei Hände sind zwei Plätze. Große Dinge brauchen mehr, ein Baumstamm etwa 10 Plätze oder 5 Leute mit je zwei Händen.
- **Wer nichts zu essen findet**, wird schwach (langsamer, schlecht gelaunt, denkt fast nur ans Essen), stirbt aber nicht.
- **Entdecken durch Ausprobieren:** NPCs kombinieren Dinge miteinander oder mit der Welt (Wasser + Pflanze, Stein + Stock, Axt + Baum). Meist passiert nichts, manchmal entsteht etwas Nützliches. So entwickeln sich einzelne Personen und Dörfer verschieden.

### Gedächtnis und Lernen (Lernen noch nicht gebaut)
- **Kurzzeitgedächtnis:** Ringpuffer mit Bedeutung. **Langzeitgedächtnis:** Einträge zu Personen, Orten, Gebäuden und Gegenständen mit Sympathie, Vertrauen, Gefahr, Bedeutung, zuletzt gesehen. Begrenzte Kapazität; Bedeutendes bleibt länger.
- **Konsolidierung im Schlaf:** verwerfen, verdichten, abklingen, festigen; hier werden Lerngewichte verrechnet. Bei zu wenig Schlaf läuft das Kurzzeitgedächtnis voll und Schwaches geht verloren.
- **Wiedererkennen** über Merkmale (Aussehen); Verwechslungen sind erlaubt.
- **Lernen über Personen und Dinge:** Beziehungswerte im Gedächtnis.
- **Lernen je Regel/Handlung:** Belohnung ist die Verbesserung von Bedürfnissen und Stimmung seit Zielbeginn, begrenzt.
- **Fähigkeiten** entstehen aus Entdeckungen (Wässern, Kochen …): lernen durch Erklärtbekommen, Zuschauen und Üben; Können steigt mit Übung und verblasst ohne.

### Dialogsystem (noch nicht gebaut)
Entschieden am 23.12.2026 ([0028](decisions/0028-simple-inner-language.md)):
- Intern sprechen NPCs eine einfache „Hulk-Sprache“. Angezeigt werden vollständige deutsche Sätze, in denen die internen Wörter **fett** sind.
- NPCs lügen nicht. Falsche Antworten durch veraltetes Wissen sind in Ordnung.

Annahmen des Auftraggebers als Ausgangspunkt:
- Fester, begrenzter Wortschatz; ein Wort hat genau eine Bedeutung; minimale Grammatik.
- Kurze Dialoge („Wo Topf“ / „Topf Küche“).
- Unbekannte Wörter werden gefiltert; bei Unverständnis folgt eine Rückfrage.
- Ein Regelwerk reicht vermutlich, kein neuronales Netz.

### Spielstand
- Bleibt im Gerät; Export und Import als Datei. Ein Import auf einem anderen Gerät setzt **exakt** an derselben Stelle fort. Zwei Durchläufe dürfen dagegen verschieden verlaufen, weil das Scrollen den Live-Bereich bestimmt.
- Nach Konfigurationsänderungen bleibt er erhalten: Geänderte Eigenschaften gelten ab dem Neuladen, Gedächtnis, Log und Gelerntes bleiben; neue NPCs entstehen an ihrem Startort; entfernte verschwinden, Erinnerungen anderer an sie bleiben; umgezogene werden an den neuen Ort gesetzt.

## Abgrenzung (nicht bauen)
Login, Server, Cloud-Sync, Mehrspieler, Sprachmodelle, Tag-/Nachtzyklus.

## Technische Vorgaben
- PWA auf GitHub Pages, offline nutzbar, keine Anmeldung, keine Fremdabhängigkeiten zur Laufzeit.
- Vue 3 ohne Build-Schritt für die Bedienung, Canvas 2D für die Welt, Simulation als reine Logik.
- Hauptsächlich genutzt auf PC-Bildschirmen im Querformat: Die Welt füllt den Bildschirm, der Infobereich sitzt links oben, die Detailansicht rechts. Tablets im Querformat genauso; im Hochformat und auf Smartphones bleibt die Bedienung eine zentrierte Spalte.
- Grafik aus einem eigenen Kachelsatz (16×16) im Stil der Abenteuerspiele auf dem Super Nintendo, ohne Grafiken aus anderen Spielen. Bedienung im Pergament-Stil.
- Oberfläche, NPC-Dialoge und README deutsch, Bedientexte ohne Anrede; NPCs duzen sich.

## Ausbaustufen
Jede Stufe ist in sich lauffähig und getestet. Liste und Stand: [status.md](status.md) (die früheren Stufen 0–7 heißen dort M0–M7).
