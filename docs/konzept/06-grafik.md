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

## Dorfkacheln (Kenney *Roguelike/RPG Pack*)
| Teil | Zellen |
|---|---|
| Dach braun / hell (3×3: Ecken, Kanten, Mitte) | Spalten 24–26 / 17–19, Zeilen 21–23 |
| Wand hell / grau / Holz (links, Mitte, rechts) | Zeile 16, ab Spalte 17 / 20 / 37 |
| Tür, Fenster (über die Wand gelegt, `cells`) | [32, 0], [42, 1] |
| Brunnen (3×3) | Spalten 2–4, Zeilen 3–5 |
| Pflaster, Feldpflanzen, Wegweiser | [7, 2]; [22, 10], [22, 11]; [19, 0] |

Katalogeinträge mit `cells` werden übereinander gezeichnet (Wand + Tür).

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

## Bedienoberfläche: Pergament-Thema (Entscheidung 04.12.2026)
- Kopfleiste, Menü, Meldungen, Detailansicht und Knöpfe im Stil von RPG-Dialogfenstern: helles Pergament (`--paper`), dunkelbrauner 4-px-Pixelrahmen mit abgestuften Ecken, innen helle Zierlinie (alles per `box-shadow`, keine Bilder). Balken segmentiert, ab 70 % orange.
- Schrift **VT323** (`app/assets/fonts/vt323.woff2`, SIL Open Font License 1.1, `LICENSE-vt323.txt`), Grundgröße 20 px; auch für Dorfnamen in der Chunkübersicht.
- Farben als CSS-Variablen in `app/css/app.css`; Status nie nur per Farbe (Prozentzahl, „!“).

## Eigene Kacheln
Nur wenn der Kenney-Satz etwas nicht hat. Stil und Palette des Satzes übernehmen, 16×16, eigene Datei `app/assets/custom.png`, Eintrag in diesem Dokument mit Zweck.
