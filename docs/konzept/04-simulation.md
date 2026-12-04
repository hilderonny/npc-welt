# Simulation

- **Feste Schrittweite** (Tick); die Spielzeit zählt nur Ticks, keine Uhrzeit, **kein Tag-/Nachtzyklus**.
- **Pause**, wenn die App verborgen oder geschlossen ist (`visibilitychange`). Kein Hochrechnen beim Wiederkommen.
- **Live-Bereich:** der Chunk unter der Bildschirmmitte und seine 8 Nachbarn. Nur NPCs darin werden simuliert.
- **Außerhalb eingefroren:** NPCs außerhalb behalten ihren Zustand unverändert und machen weiter, sobald ihr Bereich wieder live ist. Ihre Bewegungen über den Rand hinaus führen sie in eingefrorene Bereiche, wo sie anhalten.
- In der globalen Ansicht wird nichts simuliert.
- **Zufall:** je NPC ein eigener `Rng`, dazu einer für die Welt; alle Zustände kommen in den Spielstand.
- **Determinismus:** Gleicher Spielstand + gleiche Folge von Live-Bereichen → gleicher Verlauf. Zwei Durchläufe dürfen sich unterscheiden, weil das Scrollen den Live-Bereich bestimmt.
- **Leistung:** Simulation als reine Logik in `app/js/sim/`, zunächst im Hauptthread, später in einem Web Worker, damit das Scrollen flüssig bleibt.
