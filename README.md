# NPC-Welt

Eine riesige, generierte Pixelwelt in Draufsicht, bevölkert von NPCs mit Bedürfnissen, Gedächtnis und Lernfähigkeit. Sie spielen nicht selbst mit, Sie **beobachten**: Welt verschieben, zoomen, NPCs antippen und in deren Gedankenprotokoll lesen, wie sie entscheiden, sich erinnern und dazulernen.

Läuft als **PWA** im Browser, optimiert für Smartphone und Tablet im Hochformat. Keine Installation, keine Anmeldung, kein Server. Der Spielstand bleibt im Gerät und lässt sich als Datei auf andere Geräte übertragen.

Die NPCs folgen den Grundideen von [npc-ki](https://github.com/hilderonny/npc-ki) (Utility-Entscheidungen mit gewichtetem Zufall, Wahrnehmung über Ereignisse der Welt, Gedächtnis, Lernen, Sprache aus Vorlagen), nicht dessen technischer Umsetzung.

## Stand

Generierte Welt mit Biomen und Dörfern (Häuser, Brunnenplatz, Straßen, Felder; Name in der Kopfleiste) und Bewohnern, die nach Durst, Hunger und Müdigkeit selbst entscheiden (Brunnen, Essen und Schlafen zu Hause, Feldarbeit, Umhergehen), NPC antippen: Kamera folgt, Detailansicht mit Bedürfnissen und Gedankenprotokoll in der unteren Bildschirmhälfte, Denkblase, Punkte in der Chunkübersicht; NPCs unterhalten sich (Gruß, Fragen, Smalltalk, Abschied) über Ereignisse mit Reichweite und Lautstärke, Dialogleiste mit Porträt und Lautsprecherblase, Lärm stört das Verstehen, NPCs gehen weg oder mahnen zur Ruhe; Verschieben per Wischen, drei Zoomstufen, Figuren aus Grafikschichten, Spielstand speichern, exportieren und importieren. Gedächtnis und Lernen folgen, siehe [docs/status.md](docs/status.md).

## Starten

```
npm install
npm start          # http://127.0.0.1:8080
```

## Arbeitsweise

Das Projekt wird im Gespräch mit Claude entwickelt und folgt der [KI-Projektvorlage](https://github.com/hilderonny/kiprojektvorlage). Änderungswünsche an Welt, Dörfern und NPCs genügen als Satz („Alma soll neugieriger sein“). Größere Vorhaben laufen als Meilenstein:

| Schritt | Im Chat |
|---|---|
| Stand erfragen | „Wie ist der Stand?“ |
| Planen | „Plane M5“ |
| Umsetzen | „Setze M5 um“ |
| Idee festhalten | „Notiere als Idee: …“ |
| Ablauf ändern | „Ändere den Prozess: …“ |

## Entwicklung

| Befehl | Zweck |
|---|---|
| `npm run fix` | formatieren und Service Worker neu erzeugen (nach jeder Änderung in `app/`) |
| `npm run check` | Lint, Format und alle Logik- und Dokumentationstests; läuft vor jedem Commit und in der CI |
| `npm run test:e2e` | Oberflächentests (Chromium über Playwright) |

Veröffentlichung: GitHub Actions lädt `app/` nach grüner Prüfung auf GitHub Pages (Branch `main`, Einstellung „Pages → Quelle: GitHub Actions“).

## Dokumentation

- [Spezifikation](docs/spec.md) – was die Welt können soll (deutsch)
- [Status](docs/status.md) – Meilensteine und Ideen
- [Entscheidungen](docs/decisions/README.md) und [Architektur](docs/architecture/README.md) – für Claude, englisch
- [Pläne](plans/README.md) – ein Plan je Meilenstein

## Grafik und Lizenzen

- Code: [0BSD](LICENSE)
- Schrift: [VT323](https://fonts.google.com/specimen/VT323) von Peter Hull, SIL Open Font License 1.1 (`app/assets/fonts/`)
- Grafiken: [Kenney](https://kenney.nl) – *Roguelike Characters* und *Roguelike/RPG Pack*, beide **CC0** (`app/assets/kenney/`). Namensnennung nicht nötig, aber gern gesehen: Danke, Kenney!
