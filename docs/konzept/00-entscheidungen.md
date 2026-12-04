# Entscheidungen im Überblick

Abgestimmt mit dem Nutzer am 03./04.12.2026. Einzelheiten in den folgenden Dokumenten.

| Thema | Entscheidung | Details |
|---|---|---|
| Rolle des Nutzers | Nur Zuschauer. NPC antippen → Eigenschaften und Gedankenprotokoll (Log) | [02](02-darstellung-und-bedienung.md) |
| Weiterentwicklung | Die Welt verändert sich nicht von selbst (keine neuen Gebäude, Geburten, Tode). Änderungen wünscht der Nutzer, Claude setzt sie per Konfiguration/Code um, Nutzer lädt neu | [01](01-welt.md), [07](07-arbeitsweise.md) |
| NPC-Verhalten | Dynamisch: Bedürfnisse (essen, trinken, schlafen …) nach Bedarf, Fähigkeiten, Beziehungen, **Gedächtnis und Lernen von Anfang an** – das ist der Sinn der Simulation | [03](03-npcs.md) |
| Zeit | Kein Tag-/Nachtzyklus, immer Tag. Geschlossene App = Pause, kein Hochrechnen | [04](04-simulation.md) |
| Welt | Aus Startwert generiert, potenziell unbegrenzt, Chunks, Biome, Ortschaften; dazu Überschreibungen per Konfiguration. Gleicher Startwert → **exakt** gleiche Inhalte | [01](01-welt.md) |
| Simulationsbereich | Live nur sichtbarer Chunk + Nachbarn; NPCs außerhalb sind **eingefroren** und machen bei Rückkehr weiter | [04](04-simulation.md) |
| Wiederholbarkeit | Zwei Durchläufe dürfen verschieden verlaufen (hängt vom Scrollen ab). Pflicht: Export → Import auf anderem Gerät setzt **exakt** an derselben Stelle fort | [05](05-spielstand.md) |
| Zoom | Drei Stufen über zwei Knöpfe (kein Zwei-Finger-Zoom): Normal (Sprites), Chunkübersicht (Kachel = Pixel), Global (Chunk = Pixel, nicht live) | [02](02-darstellung-und-bedienung.md) |
| Denken/Sprechen | Denken: Sprechblase „…“. Sprechen: Dialogleiste unten mit Porträt + Name, nur für sichtbare NPCs, nur der neueste Dialog; kleine Sprechblase mit Lautsprechersymbol am Sprecher. Vollständige Historie im Log | [02](02-darstellung-und-bedienung.md) |
| Lärm | Durcheinanderreden ist gewollt; NPCs nehmen Lärm wahr und lernen, damit umzugehen (beobachtbar) | [03](03-npcs.md) |
| Grafik | Kenney *Roguelike Characters* + *Roguelike/RPG Pack* (CC0, 16×16). Figuren aus Schichten. Porträt = Kopf des Sprites, doppelt groß. Eigene Kacheln nur wenn nötig, im selben Stil | [06](06-grafik.md) |
| Spielstand | IndexedDB; Export/Import als Datei (Startwert, Konfigurations-Überschreibungen, Zustand, Logs). Nach Konfigurationsänderungen bleibt der Spielstand erhalten | [05](05-spielstand.md) |
| Technik | PWA, Vue 3 ohne Build-Schritt für die Oberfläche, Canvas für die Welt, Simulation als reine Logik (später Web Worker) | [CLAUDE.md](../../CLAUDE.md) |
| Format | Hochformat, Smartphone/Tablet optimiert; PC: Welt über volle Breite, Bedienung zentriert | [02](02-darstellung-und-bedienung.md) |
| Sprache | Oberfläche, NPC-Dialoge, README deutsch; Code englisch | [CLAUDE.md](../../CLAUDE.md) |
