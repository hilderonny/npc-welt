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
