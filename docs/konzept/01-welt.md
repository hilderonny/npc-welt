# Welt und Generator

## Grundsatz
- Die Welt ist eine unbegrenzte Kachelfläche (16×16-Kacheln), aufgeteilt in **Chunks** von 64×64 Kacheln (`CHUNK_SIZE`).
- Alles Generierte ergibt sich aus **Startwert + Koordinaten**. Chunks werden erst erzeugt, wenn sie gebraucht werden, und können jederzeit verworfen und neu erzeugt werden.
- **Exakt reproduzierbar**: eigener Hash (`hash32`) und Zufall (`Rng`, sfc32), nur Ganzzahlarithmetik, kein `Math.random()`. Ein Referenz-Hash im Test bemerkt jede Änderung am Ergebnis.
- Gespeichert werden nur Startwert und Abweichungen (Konfiguration, Zustand der NPCs), nie die generierten Kacheln.

## Biome (Stand Grundgerüst)
Aus zwei Rauschkarten (Höhe, Feuchte): Ozean, Strand, Wiese, Wald, Wüste, Gebirge. Bäume je Biom mit eigener Dichte. Weitere Biome (z. B. Sumpf, Schnee) nach Bedarf; Kacheln dafür zuerst im Kenney-Satz suchen.

## Ortschaften (geplant)
- Generator platziert Dörfer deterministisch (z. B. höchstens eines je Region aus mehreren Chunks, nur auf geeignetem Land).
- Ein Dorf besteht aus Gebäuden (Wohnhäuser, Brunnen, Felder, Markt, Taverne …), Wegen und Bewohnern. Jeder Bewohner hat ein Zuhause und Fähigkeiten passend zum Dorf (Bauer, Händler, Wirt …).
- Gebäude und Dinge sind für NPCs wahrnehmbar und nutzbar (Brunnen → trinken, Bett → schlafen, Feld → arbeiten).
- Jedes Dorf und jeder NPC hat eine stabile Id aus dem Generator (z. B. `village:12:-3`, `npc:12:-3:4`), damit Konfiguration und Spielstand darauf verweisen können.

## Überschreibungen (geplant)
`app/config/` enthält neben `world.json` Dateien für einzelne Dörfer und NPCs. Sie werden nach dem Generieren angewendet:
- vorhandene Dörfer/NPCs ändern (Name, Persönlichkeit, Fähigkeiten, Beziehungen, Gebäude)
- neue hinzufügen, generierte entfernen
- Format: JSON, je Eintrag die stabile Id. Einzelheiten werden festgelegt, wenn Dörfer gebaut werden.

## Globale Ansicht
Für die Zoomstufe „Global“ liefert `chunkBiome()` das Biom eines Chunks aus seiner Mitte, ohne den Chunk zu erzeugen. Dörfer werden dort später als eigene Markierung gezeigt.
