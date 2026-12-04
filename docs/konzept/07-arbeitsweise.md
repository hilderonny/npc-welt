# Arbeitsweise

- Die Welt entwickelt sich nicht von selbst weiter. Der Nutzer beobachtet und wünscht sich Änderungen („Dorf X bekommt eine Schmiede“, „Alma soll neugieriger sein“, „NPCs sollen Lärm stärker spüren“).
- Claude setzt das um:
  - **Konfiguration** in `app/config/` für einzelne Dörfer und NPCs (bevorzugt)
  - **Code** für neue Regeln, Fähigkeiten, Ereignisse, Gebäude oder Generatorverhalten
- Danach: `npm run check`, committen, pushen; nach Veröffentlichung lädt der Nutzer neu. Der Spielstand bleibt erhalten (Regeln in [05](05-spielstand.md)).
- Generatoränderungen, die bestehende Welten verändern, vorher ansagen.
