# Welt und Generator

## Grundsatz
- Die Welt ist eine unbegrenzte Kachelfläche (16×16-Kacheln), aufgeteilt in **Chunks** von 64×64 Kacheln (`CHUNK_SIZE`).
- Alles Generierte ergibt sich aus **Startwert + Koordinaten**. Chunks werden erst erzeugt, wenn sie gebraucht werden, und können jederzeit verworfen und neu erzeugt werden.
- **Exakt reproduzierbar**: eigener Hash (`hash32`) und Zufall (`Rng`, sfc32), nur Ganzzahlarithmetik, kein `Math.random()`. Ein Referenz-Hash im Test bemerkt jede Änderung am Ergebnis.
- Gespeichert werden nur Startwert und Abweichungen (Konfiguration, Zustand der NPCs), nie die generierten Kacheln.

## Biome (Stand Grundgerüst)
Aus zwei Rauschkarten (Höhe, Feuchte): Ozean, Strand, Wiese, Wald, Wüste, Gebirge. Bäume je Biom mit eigener Dichte. Weitere Biome (z. B. Sumpf, Schnee) nach Bedarf; Kacheln dafür zuerst im Kenney-Satz suchen.

## Ortschaften (`village.mjs`)
- **Regionen** aus 3×3 Chunks (192×192 Kacheln). Je Region höchstens ein Dorf; 75 % der geeigneten Regionen bekommen eines. Geeignet: Mitte auf Wiese, Wald oder Wüste, das ganze Dorfgebiet (61×61 Kacheln, Stichproben) Land ohne Gebirge. Bis zu 8 Kandidatenorte je Region. Die Dorfmitte hält 42 Kacheln Abstand zum Regionsrand, Dörfer überlappen also nie.
- Aufbau: Pflasterplatz (7×7) mit Brunnen (3×3) in der Mitte, Wegweiser, vier Hauptstraßen (3 breit, 8–21 lang, enden vor Wasser), 4–10 Häuser entlang der Straßen, 1–3 Felder am Rand, Trampelpfade von jeder Haustür zur Straße (Breitensuche). Bäume im Dorf und 2 Kacheln um alle Anlagen werden entfernt.
- **Häuser**: von außen mit Dach, ohne Innenraum (Entscheidung 04.12.2026). Dach über alle Zeilen außer der untersten, unten die Wand mit Tür (Mitte) und Fenstern. NPCs betreten das Haus später durch die Tür und sind dann unsichtbar. **Später gewünscht:** Haus antippen → Innenraum als eigene kleine Welt („Dungeon“) ansehen.
- Ein Stil je Dorf (Dach braun/hell × Wand hell/grau/Holz, je Haus leicht variiert); in der Wüste nur braune Dächer.
- **Namen** aus Silben (`Eichen…` + `…brunn`), deterministisch je Region.
- **Ids**: Dorf `village:rx:ry` (Regionskoordinaten), Gebäude `village:rx:ry:well`, `…:house0`, `…:field0` (Reihenfolge der Platzierung). Gebäudeliste in `World.village(rx, ry).buildings` mit Lage, Größe und Tür.
- Gegenstände blockieren den Weg, außer Feldpflanzen (`isWalkable` in `tiles.mjs`).
- Der Generator stempelt das Dorfraster in die Chunks; `World` hält Dörfer im Zwischenspeicher. Die Bedienung zeigt den Namen des Dorfs unter der Bildschirmmitte (Id als Tooltip), die Chunkübersicht Namen, die globale Ansicht Häuschen.

## Überschreibungen (`app/config/villages.json`)
Schlüssel = Dorf-Id, Werte (alle optional):

```json
{
  "village:0:0": { "name": "Mühlbach", "houses": 8, "fields": 2 },
  "village:2:1": { "remove": true },
  "village:5:5": { "add": true }
}
```
- `name`, `houses` (Anzahl, soweit Platz), `fields`; `remove` entfernt das Dorf; `add` erzwingt eines (an geeigneter Stelle, sonst Regionsmitte).
- Achtung: `houses`/`fields` ändern die Zufallsfolge des Dorfs, die übrigen Gebäude können sich verschieben. Für NPCs (Stufe 2) folgt eine eigene Datei.

## Globale Ansicht
Für die Zoomstufe „Global“ liefert `chunkBiome()` das Biom eines Chunks aus seiner Mitte, ohne den Chunk zu erzeugen. Dörfer erscheinen dort als Häuschen (`villageSite()`, ohne Raster).
