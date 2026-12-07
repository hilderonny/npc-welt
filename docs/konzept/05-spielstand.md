# Spielstand, Export und Import

- Laufender Spielstand in IndexedDB (`npc-welt` → `saves` → `current`), gespeichert bei Pausen, nach Bedienaktionen und in Abständen.
- Beim Start läuft auch der Spielstand aus IndexedDB durch `parseSave` (Prüfung und Migration); ist er unlesbar, entsteht eine neue Welt mit Hinweis im Menü. Fehlende oder leere Stufe-4-Felder (Geselligkeit, Ruhebedarf, Lärm, Gehörtes …) werden mit Startwerten ergänzt (`repairNpc`).
- **App-Update:** Übernimmt ein neuer Service Worker die Seite, lädt sie einmal neu, damit sofort die neue Version läuft.
- **Export:** Datei `spielstand-JJJJ-MM-TT.npcwelt.json` (Format `npc-welt-save`, `version`). Inhalt: Startwert, Simulationsschritt, Zufallszustände, Kamera, Zustand aller bisher aktiven NPCs (Ort, im Haus, Bedürfnisse, Ziel mit Restweg, Wartezeit, Gewichte, Zufallszustand, Log; später Gedächtnis und Fähigkeiten). Feste Eigenschaften (Name, Persönlichkeit, Zuhause) werden nicht gespeichert, sondern beim Laden neu berechnet. Version 3 (seit Stufe 4: Geselligkeit, Ruhebedarf, Lärm, Gehörtes, Zeitpunkte des letzten Sprechakts und der letzten Mahnung; Gespräche stecken im Ziel; Migration von 2), Konfigurations-Überschreibungen (geplant).
- **Import:** strenge Prüfung (`parseSave`); ältere Versionen werden über `MIGRATIONS` angehoben, neuere abgelehnt. Danach geht es **exakt** an derselben Stelle weiter.
- Die App selbst gehört nicht zum Export; sie liegt als PWA auf GitHub Pages.
- **Konfigurationsänderungen** (durch Claude): Spielstand bleibt erhalten. Regeln:
  - geänderte Eigenschaften gelten ab dem Neuladen; Gedächtnis, Log und Gelerntes bleiben
  - neue NPCs entstehen an ihrem Startort
  - entfernte NPCs werden aus dem Spielstand gelöscht (Erinnerungen anderer an sie bleiben)
  - umgezogene NPCs werden an den neuen Ort gesetzt
- Ändert sich die Struktur des Spielstands: `SAVE_VERSION` erhöhen und Migration schreiben.
