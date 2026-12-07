# NPC-Welt

Eine riesige, generierte Pixelwelt in Draufsicht, bevölkert von NPCs mit Bedürfnissen, Gedächtnis und Lernfähigkeit. Sie spielen nicht selbst mit, Sie **beobachten**: Welt verschieben, zoomen, NPCs antippen und in deren Gedankenprotokoll lesen, wie sie entscheiden, sich erinnern und dazulernen.

Läuft als **PWA** im Browser, optimiert für Smartphone und Tablet im Hochformat. Keine Installation, keine Anmeldung, kein Server. Der Spielstand bleibt im Gerät und lässt sich als Datei auf andere Geräte übertragen.

Die NPCs folgen den Grundideen von [npc-ki](https://github.com/hilderonny/npc-ki) (Utility-Entscheidungen mit gewichtetem Zufall, Wahrnehmung über Ereignisse der Welt, Gedächtnis, Lernen, Sprache aus Vorlagen), nicht dessen technischer Umsetzung.

## Stand

Generierte Welt mit Biomen und Dörfern (Häuser, Brunnenplatz, Straßen, Felder; Name in der Kopfleiste) und Bewohnern, die nach Durst, Hunger und Müdigkeit selbst entscheiden (Brunnen, Essen und Schlafen zu Hause, Feldarbeit, Umhergehen), NPC antippen: Kamera folgt, Detailansicht mit Bedürfnissen und Gedankenprotokoll in der unteren Bildschirmhälfte, Denkblase, Punkte in der Chunkübersicht; NPCs unterhalten sich (Gruß, Fragen, Smalltalk, Abschied) über Ereignisse mit Reichweite und Lautstärke, Dialogleiste mit Porträt und Lautsprecherblase, Lärm stört das Verstehen, NPCs gehen weg oder mahnen zur Ruhe; Verschieben per Wischen, drei Zoomstufen, Figuren aus Grafikschichten, Spielstand speichern, exportieren und importieren. Gedächtnis und Lernen folgen, siehe [docs/fahrplan.md](docs/fahrplan.md).

## Starten

```
npm install
npm start          # http://127.0.0.1:8080
```

## Entwicklung

| Befehl | Zweck |
|---|---|
| `npm test` | Logik-Tests (Node) |
| `npm run test:e2e` | Oberflächentests (Chromium über Playwright) |
| `npm run lint` / `npm run format` | ESLint und Prettier |
| `npm run sw` | Service Worker neu erzeugen (nach jeder Änderung in `app/`) |
| `npm run check` | alles vor einem Commit |

Veröffentlichung: GitHub Actions lädt `app/` auf GitHub Pages (Branch `main`, Einstellung „Pages → Quelle: GitHub Actions“).

## Dokumentation

- [Konzept](docs/konzept/) – alle Entscheidungen zu Welt, Darstellung, NPCs, Simulation, Spielstand und Grafik
- [Fahrplan](docs/fahrplan.md) – Ausbaustufen

## Grafik und Lizenzen

- Code: [0BSD](LICENSE)
- Schrift: [VT323](https://fonts.google.com/specimen/VT323) von Peter Hull, SIL Open Font License 1.1 (`app/assets/fonts/`)
- Grafiken: [Kenney](https://kenney.nl) – *Roguelike Characters* und *Roguelike/RPG Pack*, beide **CC0** (`app/assets/kenney/`). Namensnennung nicht nötig, aber gern gesehen: Danke, Kenney!
