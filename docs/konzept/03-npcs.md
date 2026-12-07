# NPCs

Übernommen werden die **Grundideen** von npc-ki (`konzept/` dort), nicht dessen Formate (Binärformat, Wort-Hashes, Textkonfiguration). Umsetzung als reine JavaScript-Logik in `app/js/sim/`.

## Grundsätze aus npc-ki
- **Kein Sprachmodell.** Sprache aus Vorlagen mit Platzhaltern, mehrere Varianten, abhängig von Stimmung, Beziehung und Anlass. Jede Vorlage gehört zu einem Sprechakt (Gruß, Frage, Antwort, Bitte, Danken, Warnen, Smalltalk, Erzählen, Lehren, zur Ruhe mahnen …).
- **Keine direkte NPC-Kommunikation.** Alles läuft als Ereignis durch die Welt (Art, Urheber, Ziel, Stärke, Ort). Die Welt regelt Reichweite, Sichtlinie und Lautstärke.
- **Entscheidung:** Utility-Bewertung mit gewichtetem Zufall (eigener `Rng` je NPC) plus Regeln. **Ziele mit Mindestdauer** gegen Flackern.
- **Persönlichkeit** (zunächst vier Merkmale, erweiterbar, z. B. Geselligkeit, Neugier, Geduld, Mut) beeinflusst Bewertungen und Wirkungen.
- **Ablauf je Schritt:** wahrnehmen → filtern (Stärke × Wachheit) → Kurzzeitgedächtnis → Bedürfnisse/Stimmung → Bewerten und Entscheiden → Handeln → (im Schlaf) Konsolidieren.

## Umsetzung Stufe 2 (Stand)
- **Bewohner** (`residents.mjs`): je Haus 1–3, Id `npc:rx:ry:i` (Dorfregion + laufende Nummer), Vorname aus einer Liste (im Dorf eindeutig), Aussehen aus `lookSeed`, Persönlichkeit `sociability`, `curiosity`, `patience`, `courage` (0–100), Zuhause = Haus-Id, Fähigkeit `farming` (30–70) für den Ersten je Haus und ein Drittel der übrigen, sofern das Dorf Felder hat, eigene Grundraten der Bedürfnisse. Diese Eigenschaften werden **nicht gespeichert**, sondern bei jedem Laden aus Startwert + Konfiguration berechnet – Konfigurationsänderungen wirken also sofort.
- **Bedürfnisse** 0–10000 (Prozent im Log): Durst, Hunger, Müdigkeit steigen je Schritt (Schlaf: Durst/Hunger halb so schnell; Feldarbeit: schneller).
- **Handlungen** und Bewertung (`brain.mjs`, ganzzahlig, × Lerngewicht/1000, Gewichte vorerst fest 1000):

| Handlung | Ort | Bewertung | Wirkung |
|---|---|---|---|
| Trinken | Ring um den Brunnen | Durst²/10000 | Durst −400/Schritt |
| Essen | zu Hause (im Haus, unsichtbar) | Hunger²/10000 | Hunger −150/Schritt |
| Schlafen | zu Hause | ab Müdigkeit 25 %: Müdigkeit²/10000 | Müdigkeit −40/Schritt |
| Feldarbeit | zufällige Feldkachel (nur mit `farming`) | 1500 + 20 × Geduld | 80–160 Schritte |
| Umhergehen | zufälliger Punkt im Dorf | 600 + 15 × Neugier | danach 10–30 Schritte stehen |
| Ausruhen | hier | 900 | 20–40 Schritte |

- **Auswahl:** alle Kandidaten mit mindestens 60 % des besten Werts, gewichteter Zufall (eigener `Rng` je NPC). Ziele laufen bis zum Ende; Feldarbeit, Umhergehen, Ausruhen dürfen nach mindestens 20 Schritten abgebrochen werden, wenn ein Bedürfnis 85 % erreicht.
- **Wege:** 2 Kacheln je Sekunde, A* auf Kacheln (`path.mjs`), Gegenstände blockieren außer Feldpflanzen; Häuser betritt der NPC über den Platz vor der Tür. Kein Weg → Log-Eintrag, kurz warten.
- **Log:** Abwägen mit allen Werten, Ankunft, Ergebnis; höchstens 200 Einträge je NPC.

## Umsetzung Stufe 4: Sprechen (Stand)
Plan: [stufe-4-sprechen.md](../plaene/stufe-4-sprechen.md). Keine direkte Kommunikation: Sprechakte sind Ereignisse `{ seq, tick, act, speaker, name, target, x, y, inside, home, volume, text, topic }`, zugestellt am Ende des Schritts (`events.mjs`).

| Regel | Wert |
|---|---|
| Reichweite je Lautstärke 1/2/3 | 4 / 8 / 14 Kacheln (euklidisch) |
| Haus | drinnen hört nur, wer im selben Haus ist; draußen hört nichts von drinnen |
| Hindernisse | je blockierender Kachel auf der Linie (Bresenham) Lautstärke −1 |
| Lärm je Hörer | Σ Lautstärke × (Reichweite − Abstand) × 10000 / (3 × Reichweite), höchstens 10000; geglättet: steigt um ½ der Differenz, sinkt um ⅛ |
| kein Lärm | eigener Sprechakt, an mich gerichtet, von meinem Gesprächspartner |
| Verstehen | Fehlchance `min(90, Lärm % − 40)` %; nicht verstanden → „Höre … nur undeutlich“, Antwort „Wie bitte?“ |
| Gehörtes | `heard` (höchstens 8), im nächsten Schritt verarbeitet |

**Bedürfnisse** (zusätzlich, 0–10000): Geselligkeit steigt je Schritt um 2 + Geselligkeit/20 (nicht im Schlaf), −600 je eigenem Sprechakt, −300 je verstandenem Satz an mich. Ruhebedarf steigt um (Lärm − Toleranz)/4, Toleranz (20 + Geduld/2) %, sonst −30 je Schritt (im Haus −80). Ruhebedarf ab 85 % unterbricht Feldarbeit, Umhergehen, Ausruhen.

| Handlung | Bewertung | Ablauf |
|---|---|---|
| Unterhalten | Geselligkeit²/10000 × (50 + Geselligkeit)/100 × Gesprächigkeit/100; nur mit Partner im Umkreis 12, live, wach, nicht im Gespräch, gleicher Ort (draußen oder selbes Haus) | Partner nach Nähe gewichtet, seitlich daneben stellen, 1–3 Themenrunden, Abschied |
| Antworten | keine Bewertung: Regel beim Hören eines Grußes an mich (nicht im Gespräch, kein Körperbedürfnis ≥ 85 %) | unterbricht das laufende Ziel |
| Weggehen | Ruhebedarf²/10000 × (100 − Geduld)/100, nur mit Lärmschwerpunkt | 10–15 Kacheln vom Lärmschwerpunkt weg, 10–20 Schritte stehen |
| Zur Ruhe mahnen | Ruhebedarf²/10000 × Mut/100, höchstens alle 20 Schritte | lauter Ruf `hush` ohne Ziel |
| Ausruhen | wie bisher | dient als „Abwarten“ |

**Gespräch** (im Ziel, kommt in den Spielstand): Initiator `greet` → Antwort `greet_back` → Thema (`ask_activity`, `smalltalk`, `tell_need` ab 50 % Bedürfnis; kein Thema doppelt) → Antwort (`answer_activity`, `smalltalk_reply`, `comment_need`) → … → `farewell`, Antwort `farewell`. Antwort nach 2–4 Schritten, mindestens 6 Schritte zwischen eigenen Sprechakten. Zeitüberschreitung: 12 Schritte (Initiator) bzw. 20 (Antwortender) → „… antwortet nicht“. Partner weiter als 3 Kacheln oder an anderem Ort → Gespräch endet. „Wie bitte?“ → letzten Satz lauter wiederholen (höchstens 3). Mahnung im Gespräch: Geduld ≥ 50 → leiser reden, sonst aufhören. Gegenseitiges Ansprechen: wer schon gegrüßt hat und die kleinere Id hat, führt. Auf dem Weg zum Partner höchstens 120 Schritte, dreimal neu ansetzen.

**Vorlagen** (`speech.mjs`): je Sprechakt mindestens 4 Varianten ohne Bedingung, dazu Varianten mit Bedingung (schlechte Stimmung = Mittel aller Bedürfnisse ≥ 60 %, Merkmal ab Wert, Bedürfnis). Platzhalter `{name}`, `{target}`, `{need}`, `{activity}`, `{place}`, `{village}`. Duzen, Dorfton.

**Gesprächigkeit:** `app/config/world.json` → `"speech": { "talkiness": 100 }` (Prozent).

**Log:** „Sage zu Alma: „…““, „Rufe: „…““, „Höre Alma: „…““, „Höre Alma nur undeutlich (Lärm 63 %)“, „Gespräch mit Alma beendet.“

## Überschreibungen (`app/config/npcs.json`)
```json
{
  "npc:0:0:3": { "name": "Alma", "personality": { "curiosity": 90 }, "skills": { "farming": 80 } },
  "npc:0:0:5": { "remove": true }
}
```
Einzelne Merkmale genügen, der Rest bleibt generiert. Entfernte NPCs fallen beim Laden aus dem Spielstand.

## Bedürfnisse
Hunger, Durst, Müdigkeit/Wachheit, Geselligkeit, Ruhe (Lärmempfindlichkeit), weitere nach Bedarf. Kein Tagesplan: gegessen, getrunken und geschlafen wird, wenn das Bedürfnis es verlangt.

## Gedächtnis
- **Kurzzeit:** Ringpuffer mit Bedeutung. **Langzeit:** Einträge zu Dingen (Personen, Orte, Gebäude, Gegenstände) mit Sympathie, Vertrauen, Gefahr, Bedeutung, zuletzt gesehen.
- Kapazitätsgrenzen, Vergessen; Bedeutendes bleibt länger.
- **Konsolidierung im Schlaf:** verwerfen, verdichten, abklingen, festigen; hier werden Lerngewichte verrechnet. Zu wenig Schlaf → Kurzzeitgedächtnis läuft voll, Schwaches geht verloren.
- Wiedererkennen über Merkmale (Aussehen), Verwechslungen sind erlaubt.

## Lernen
1. **Über wen/was:** Beziehungswerte im Gedächtnis.
2. **Gewicht je Regel/Handlung:** Belohnung = Verbesserung der Bedürfnisse + Stimmung seit Zielbeginn; verrechnet in der Konsolidierung, begrenzt.
3. **Fähigkeiten** aus einem festen Katalog (Feldarbeit, Handel, Kochen …): lernen durch Erklärt-bekommen, Zuschauen, Üben; Können steigt mit Übung, verblasst ohne.

## Lärm (gewünschtes Beobachtungsbeispiel)
- Sprechen erzeugt Ereignisse mit Lautstärke; die Welt summiert Lärm je Ort.
- Lärm senkt das Bedürfnis „Ruhe“ und stört Gespräche (Gehörtes wird unsicher oder geht verloren).
- Handlungen: weggehen, zur Ruhe mahnen, lauter reden, abwarten. Welche hilft, lernen NPCs über die Gewichte – ob sie sich koordinieren, soll sich zeigen, nicht vorgegeben sein.

## Log
Jeder NPC führt ein Log in Klartext (deutsch) mit Simulationsschritt: Wahrnehmung, Kandidaten mit Bewertung, gewählte Handlung, Gesagtes/Gehörtes, Erinnern, Gelerntes, Konsolidierung. Begrenzte Länge je NPC, älteste Einträge fallen weg; der Export enthält das Log.
