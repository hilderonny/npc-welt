# Spielstand, Export und Import

- Laufender Spielstand in IndexedDB (`npc-welt` → `saves` → `current`), gespeichert bei Pausen, nach Bedienaktionen und in Abständen.
- **Export:** Datei `spielstand-JJJJ-MM-TT.npcwelt.json` (Format `npc-welt-save`, `version`). Inhalt: Startwert, Simulationsschritt, Zufallszustände, Kamera, Zustand aller bisher aktiven NPCs (Bedürfnisse, Gedächtnis, Gewichte, Fähigkeiten, Log), Konfigurations-Überschreibungen (geplant).
- **Import:** strenge Prüfung (`parseSave`); ältere Versionen werden über `MIGRATIONS` angehoben, neuere abgelehnt. Danach geht es **exakt** an derselben Stelle weiter.
- Die App selbst gehört nicht zum Export; sie liegt als PWA auf GitHub Pages.
- **Konfigurationsänderungen** (durch Claude): Spielstand bleibt erhalten. Regeln:
  - geänderte Eigenschaften gelten ab dem Neuladen; Gedächtnis, Log und Gelerntes bleiben
  - neue NPCs entstehen an ihrem Startort
  - entfernte NPCs werden aus dem Spielstand gelöscht (Erinnerungen anderer an sie bleiben)
  - umgezogene NPCs werden an den neuen Ort gesetzt
- Ändert sich die Struktur des Spielstands: `SAVE_VERSION` erhöhen und Migration schreiben.
