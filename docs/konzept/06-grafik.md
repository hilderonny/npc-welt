# Grafik

## Quellen
| Datei | Paket | Lizenz |
|---|---|---|
| `app/assets/kenney/terrain.png` | Kenney *Roguelike/RPG Pack* (opengameart.org/content/roguelikerpg-pack-1700-tiles) | CC0 |
| `app/assets/kenney/characters.png` | Kenney *Roguelike Characters* (kenney.nl/assets/roguelike-characters) | CC0 |

Kacheln 16×16 px mit 1 px Abstand. Zelle `[Spalte, Zeile]` liegt bei `x = Spalte × 17`, `y = Zeile × 17`.

## Katalog `app/assets/tiles.json`
- `terrain`: Name → Zelle + Durchschnittsfarbe (für die Chunkübersicht). Neue Kacheln hier eintragen.
- `characterLayers`: je Schicht alle nicht leeren Zellen.

## Figuren aus Schichten
Reihenfolge `body` → `legs` → `torso` → `hair` → `hat` (`character.mjs`). Bereiche im Charaktersatz:
- Körper (Hautfarben): Spalten 0–1, Zeilen 0–3
- Beine: Spalten 3–4
- Oberkörper/Kleidung: Spalten 6–17
- Haare und Bärte: Spalten 19–26
- Kopfbedeckungen: Spalten 28–31
- Schilde, Waffen ab Spalte 33 (noch nicht genutzt)

Offen für später: Haare und Bärte als getrennte Schichten führen; passende Farbkombinationen statt reinem Zufall; Laufanimation (der Satz hat keine – einfaches Wippen oder eigene Schrittbilder erzeugen).

## Porträt
Kopf des zusammengesetzten Sprites (oberer Teil der 16×16-Zelle), doppelt vergrößert, ohne Glättung.

## Eigene Kacheln
Nur wenn der Kenney-Satz etwas nicht hat. Stil und Palette des Satzes übernehmen, 16×16, eigene Datei `app/assets/custom.png`, Eintrag in diesem Dokument mit Zweck.
