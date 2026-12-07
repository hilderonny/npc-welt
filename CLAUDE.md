# CLAUDE.md – NPC-Welt (PWA)

## Ziel
Beobachtungsspiel: riesige, aus einem Startwert generierte Pixelwelt (Draufsicht, Stil klassischer Pixel-RPGs) mit Ortschaften, Biomen und NPCs, die nach den **Grundideen** von npc-ki handeln (nicht dessen Code). Der Nutzer spielt nicht mit, er beobachtet. Änderungen an Welt, Dörfern und NPCs wünscht er sich in Sitzungen; Claude setzt sie per Konfiguration oder Code um, der Nutzer lädt neu. **Alle Entscheidungen: `docs/konzept/`** (vor Arbeit lesen, bei neuen Entscheidungen mitpflegen). Ausbaustufen: `docs/fahrplan.md`.

## Techstack
Vue 3 (Global-Build mit Template-Compiler, `app/vendor/`) **ohne Build-Schritt** für die Bedienoberfläche; Welt auf **Canvas 2D**. Module sind `.mjs`, Templates als Strings (`/*html*/`). Spielstand in IndexedDB. Tests: `node:test` (Logik), Playwright (E2E, vorinstalliert). ESLint + Prettier. Keine CDNs, kein Server, keine Fremdabhängigkeiten zur Laufzeit.

## Befehle
```
npm install
npm start            # http://127.0.0.1:8080
npm test             # Logik-Tests
npm run test:e2e     # Oberfläche (Chromium)
npm run lint / npm run format
npm run sw           # app/sw.js neu erzeugen – nach JEDER Änderung in app/ (Test prüft)
npm run check        # vor jedem Commit, nur bei Grün committen
```

## Aufbau
- `app/js/core/`: `rng.mjs` (Hash, Zufall mit speicherbarem Zustand), `savegame.mjs` (Format, Version, Migrationen, strenge Prüfung), `storage.mjs` (IndexedDB).
- `app/js/world/`: `noise.mjs`, `biome.mjs`, `tiles.mjs` (Kachel-Ids, Begehbarkeit), `village.mjs` (Dörfer je Region, Ids, Überschreibungen), `generator.mjs` (Chunks), `world.mjs` (Cache für Chunks und Dörfer, Kachelzugriff), `character.mjs` (Aussehen aus Grafikschichten).
- `app/js/render/`: `camera.mjs` (Zoomstufen, Verschieben; rein), `renderer.mjs` (Canvas).
- `app/js/sim/`: NPC-Logik, rein und testbar (später im Web Worker): `residents.mjs` (Bewohner, feste Eigenschaften, Überschreibungen), `path.mjs` (A*), `brain.mjs` (Bedürfnisse, Utility, Ziele, Gespräche, Log), `events.mjs` (Ereignisse durch die Welt: Reichweite, Haus, Hindernisse, Lärm), `speech.mjs` (Sprechakte, deutsche Vorlagen), `simulation.mjs` (Schritte, Live-Bereich, Spielstand), `describe.mjs` (Texte der Detailansicht).
- `app/js/main.mjs`: Vue-App, Bedienung, Takt (4 Schritte/s) und weiche Darstellung.
- `app/config/`: `world.json` (Startwert, `speech.talkiness` = Gesprächigkeit in Prozent), `villages.json` (je Dorf-Id, Format in `docs/konzept/01-welt.md`), `npcs.json` (je NPC-Id, Format in `docs/konzept/03-npcs.md`). **Hier landen die Änderungswünsche des Nutzers**, wo immer möglich.
- `app/assets/`: Kenney-Kachelsätze (CC0) + `tiles.json` (Katalog: Zellen und Durchschnittsfarbe).

## Konventionen
- **Determinismus ist Pflicht:** Welt und Simulation nur mit `hash32`/`Rng` aus `core/rng.mjs`, nur Ganzzahlarithmetik in der Generierung, nie `Math.random()`, `Date.now()` oder `performance.now()` in `core/`, `world/`, `sim/` (Test prüft). Generator-Änderungen ändern den Referenz-Hash in `test/generator.test.mjs` – nur bewusst anpassen und im Commit erwähnen, denn bestehende Welten sehen danach anders aus.
- Id-Listen wie `GROUND`, `OBJECTS` nur hinten erweitern.
- **Fachlogik nie in Komponenten**: Logik ist rein (ohne DOM/Vue) und in Node testbar; die Oberfläche zeigt nur an.
- Spielstand: alles, was zum exakten Fortsetzen nötig ist (Zufallszustände, Schritt, NPC-Zustände, Kamera). Strukturänderung → `SAVE_VERSION` erhöhen + Migration in `MIGRATIONS`.
- UI deutsch, neutral formuliert (Bedientexte ohne Anrede); NPC-Dialoge deutsch. Code, Bezeichner, Commits englisch; Kommentare knapp deutsch. README deutsch.
- Status nie nur per Farbe; Bedienelemente mit `aria-label`.
- Hochformat, Smartphone/Tablet zuerst; auf breiten Bildschirmen füllt die Welt die Breite, die Bedienung bleibt eine zentrierte Spalte (`--ui-width`).
- Grafik: zuerst Kenney-Sätze; eigene Kacheln nur wenn nötig und im selben Stil (16×16, Kenney-Palette), mit Vermerk in `docs/konzept/06-grafik.md`.

Nicht bauen: Login, Server, Cloud-Sync, Mehrspieler, Sprachmodelle, Tag-/Nachtzyklus.
