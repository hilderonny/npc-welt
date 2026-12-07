# Plan Stufe 4 – Sprechen

Umsetzungsplan für eine eigene Sitzung. Vorher lesen: `CLAUDE.md`, `docs/konzept/03-npcs.md` (Grundsätze: keine direkte Kommunikation, Sprache aus Vorlagen, Lärm), `docs/konzept/02-darstellung-und-bedienung.md` (Dialogleiste), `docs/konzept/04-simulation.md`. Stand vor Stufe 4: Stufen 0–3 fertig (Dörfer, Bedürfnisse Durst/Hunger/Müdigkeit, Utility-Entscheidung, A*, Live-Bereich, Detailansicht mit Log, Denkblase, Pergament-Thema).

## Ziel
NPCs sprechen miteinander – nur über **Ereignisse durch die Welt** –, mit deutschen Vorlagen je Sprechakt. Gesagtes erscheint in einer **Dialogleiste** und als **Lautsprecherblase**, Gesagtes und Gehörtes im Log. Sprechen erzeugt **Lärm**, Lärm stört Ruhe und Verstehen; NPCs reagieren darauf (weggehen, zur Ruhe mahnen, lauter reden, abwarten). Was davon hilft, lernen sie erst in Stufe 5 – jetzt nur feste Bewertungen.

## Entscheidungen (vom Nutzer bestätigt am 07.12.2026)
1. **Themen** ohne Gedächtnis: Gruß, eigene Bedürfnisse („Ich hab Durst, ich geh zum Brunnen“), aktuelle Tätigkeit, Frage/Antwort dazu, Smalltalk über den Ort (Brunnen, Feld, Dorf), Abschied. Gespräche über Erinnertes erst in Stufe 5.
2. **Dialogleiste** unten im Pergament-Stil; bei offener Detailansicht direkt darüber. Zoomknöpfe rücken über die Leiste.
3. **Gesprächigkeit** mittel, einstellbar in `app/config/world.json`: `"speech": { "talkiness": 100 }` (Prozent, Faktor auf die Bewertung von „Unterhalten“).

## Ergänzungen aus der Durchsicht (bestätigt 07.12.2026)
- **Eigenes Gespräch ist kein Lärm:** Ereignisse, die an mich gerichtet sind oder von meinem Gesprächspartner kommen, zählen nicht zum Lärm.
- **Einheitlicher Maßstab:** `noise` liegt wie die Bedürfnisse bei 0–10000 (Anzeige in Prozent); Toleranz `(20 + patience/2) %`.
- **Reaktion auf Mahnung:** Wer im Gespräch ein `hush` hört, redet leiser (Geduld ≥ 50) oder beendet das Gespräch. Mahnen höchstens alle 20 Schritte je NPC.
- **Gleichzeitiges Ansprechen:** Sprechen sich zwei gegenseitig an, führt die kleinere Id; die andere antwortet.
- **Gespräche im Haus:** Mitbewohner im selben Haus können miteinander reden.

## Datenmodell

### Ereignis (`app/js/sim/events.mjs`, neu, rein)
```js
{ seq, tick, kind: 'speech', act, speaker, target /* Id oder null */, x, y,
  inside /* Sprecher im Haus? */, home /* Haus-Id, falls inside */, volume /* 1 leise, 2 normal, 3 laut */,
  text, topic }
```
- Gesammelt während eines Schritts, **am Ende desselben Schritts zugestellt** (nach allen NPCs, in `seq`-Reihenfolge, Empfänger nach Id sortiert). Dadurch bleibt nichts über Schritte hinweg offen, der Spielstand braucht keine Ereignisliste.
- **Reichweite** `RANGE[volume]` = 4 / 8 / 14 Kacheln (euklidisch, ganzzahlig über d² vergleichen). Wer im Haus ist, hört nur Ereignisse aus demselben Haus und umgekehrt.
- **Hindernisse**: je blockierender Kachel auf der Linie (Bresenham, `isWalkable`) Lautstärke −1 (vereinfachte Sichtlinie); ≤ 0 → nicht gehört.
- Zustellung nur an NPCs im Live-Bereich (eingefrorene hören nichts).
- Empfänger bekommt einen Eintrag in `state.heard` (Ringpuffer, max. 8): `{ tick, act, speaker, target, text, topic, loudness, understood }`. Der NPC verarbeitet `heard` in seinem nächsten Schritt (Wahrnehmen → Filtern).

### Lärm
- Je Schritt: für jeden Empfänger `noiseNow = Σ volume × (RANGE − d) / RANGE` über alle gehörten Sprechereignisse (Ganzzahl, ×100).
- `state.noise` geglättet: `noise = noise + ((noiseNow − noise) >> 2)`.
- **Verstehen**: `understood = rng.int(100) ≥ min(90, max(0, noise − 40))` (ab etwas Lärm sinkt die Chance). Nicht verstanden → Log „Verstehe {Name} nicht (Lärm …)“, Antwort „Wie bitte?“.

### Neue Bedürfnisse (in `brain.mjs` `NEEDS` hinten anfügen)
- `social` (Geselligkeit): steigt je Schritt um `rates.social` (aus `sociability`: 2 + sociability/20), sinkt beim Unterhalten (−60 je eigenem Sprechakt, −30 je verstandenem Gehörten an sich).
- `quiet` (Ruhebedarf, hoch = gestört): steigt mit `noise` über einer Toleranz (`20 + patience/2`), sinkt sonst um 30/Schritt; im Haus zusätzlich −50.
- Labels in `NEED_LABEL`: „Geselligkeit“, „Ruhebedarf“. Detailansicht zeigt sie automatisch (`describe.mjs` iteriert `NEEDS`).

### Neue Handlungen (`ACTIONS`)
| Handlung | Bewertung (× talkiness/100 bei talk) | Ablauf |
|---|---|---|
| `talk` Unterhalten | `social²/10000 × (50 + sociability)/100`, nur wenn ein Partner draußen im Umkreis 12 Kacheln und live ist | Partner wählen (gewichteter Zufall nach Nähe), hingehen bis Nachbarkachel, Gespräch (s. u.) |
| `reply` Antworten | hoch (6000), solange ein an mich gerichteter Gruß/eine Frage unbeantwortet in `heard` liegt; nicht wenn ein Bedürfnis ≥ 85 % | stehen bleiben, Gespräch als Antwortender |
| `leave` Weggehen | `quiet²/10000 × (100 − patience)/100` | Punkt 10–15 Kacheln weg vom Lärmschwerpunkt |
| `hush` Zur Ruhe mahnen | `quiet²/10000 × courage/100` | lauter Sprechakt `hush` (volume 3) ohne Ziel |
| `rest` (vorhanden) | wie bisher | dient als „Abwarten“ |
„Lauter reden“: in einem laufenden Gespräch steigt `volume` des nächsten Sprechakts um 1 (max. 3), wenn der Partner zuletzt „Wie bitte?“ gesagt hat.

### Gespräch (Zustand im Ziel, wird mitgespeichert)
`goal = { action: 'talk' | 'reply', partner, role: 'start' | 'answer', turn, waitUntil, volume, topic, ... }`
- Ablauf Initiator: `greet` → wartet auf Antwort → `ask_activity` oder `tell_need` oder `smalltalk` → wartet → ggf. eine weitere Runde (1–3 Runden, Geselligkeit) → `farewell`.
- Antwortender: hört `greet` an sich → (Entscheidung `reply`) `greet_back` → auf Frage `answer_activity`, auf Smalltalk `smalltalk_reply` → auf `farewell` `farewell`.
- **Zeitüberschreitung**: keine Antwort binnen 12 Schritten → Log „{Name} antwortet nicht“, Ziel endet.
- Ein Sprechakt pro Schritt höchstens; zwischen zwei eigenen Sprechakten mindestens 6 Schritte (lesbar).
- Wer entfernt (> 3 Kacheln) oder ins Haus gegangen ist, beendet das Gespräch.

### Sprechakte und Vorlagen (`app/js/sim/speech.mjs`, neu, rein)
```js
export const ACTS = { greet: [...], greet_back: [...], ask_activity: [...], answer_activity: [...],
  tell_need: [...], smalltalk: [...], smalltalk_reply: [...], farewell: [...], ask_repeat: [...],
  hush: [...] };
export function say(act, vars, rng, person) // → Text
```
- Je Akt **mindestens 4 Varianten**, Platzhalter `{name}` (Sprecher), `{target}`, `{need}`, `{activity}`, `{place}`, `{village}`. Variante per NPC-`Rng`; Varianten können eine Bedingung tragen (`when: { mood: 'bad' }` – Stimmung = Mittel der Bedürfnisse ≥ 60 % → schlecht; `when: { trait: 'courage', min: 60 }`).
- Beispiele (Duzen, Dorfton):
  - greet: „Grüß dich, {target}!“, „Na, {target}, alles gut?“, „Hallo {target}.“, „Ach, {target}! Schön dich zu sehen.“
  - tell_need: „Ich hab so einen Durst, ich muss zum Brunnen.“, „Mir knurrt der Magen.“, „Ich bin hundemüde.“
  - answer_activity: „Ich bin auf dem Weg zum Feld.“, „Ich ruh mich gerade aus.“
  - hush: „Ruhe da drüben!“, „Könnt ihr mal leiser sein?“
  - ask_repeat: „Wie bitte?“, „Was hast du gesagt?“, „Ich versteh kein Wort!“
- `say` muss alle Platzhalter ersetzen (Test: kein `{` im Ergebnis).

## Simulation (`simulation.mjs`)
- `step(live)`: wie bisher alle NPCs (sortiert), `brain.step` liefert Sprechereignisse über `ctx.emit(event)`; danach `deliver(events)` (Reichweite, Haus, Hindernisse, Lärm, `heard`).
- Partner-Suche braucht Nachbarn: `ctx.nearby(x, y, r)` → Liste `{id, x, y, inside}` der live NPCs (sortiert nach Id).
- Laufzeit-Anzeige (nicht gespeichert): `sim.recentSpeech` (Ring der letzten 20 Ereignisse mit Tick) und `sim.isSpeaking(id)` (8 Schritte nach eigenem Sprechakt; Denkblase dann ausblenden).
- `talkiness` aus `world.json` als Option `new Simulation(world, { saved, npcOverrides, talkiness })`.

## Spielstand
- `SAVE_VERSION` 3. Migration 2 → 3: je NPC `needs.social = 0`, `needs.quiet = 0`, `noise = 0`, `heard = []`.
- `checkNpc` in `savegame.mjs`: `social`, `quiet` Pflicht; `noise` Ganzzahl; `heard` Array.
- Ziele mit `partner` sind normale Ziel-Objekte (Prüfung bleibt: `goal.path` Array).

## Oberfläche (`main.mjs`, `renderer.mjs`, `app.css`)
- **Dialogleiste** `data-test="dialog"`: neuestes Ereignis aus `sim.recentSpeech`, dessen Sprecher **auf dem Bildschirm sichtbar** ist (Figur im sichtbaren Bereich, nicht im Haus) und höchstens 16 Schritte alt; Porträt (`renderer.drawPortrait`), Name, Text; bei `volume` 3 Text größer, bei 1 kursiv. Pergament-Rahmen wie `.detail`. Position: unten in `.ui`; mit Detailansicht `bottom: calc(50% + 8px)`; Zoomknöpfe darüber. `role="status"`, `aria-live="polite"`.
- **Lautsprecherblase** am Sprecher (Canvas, wie `bubble()`, statt Punkten ein kleines Lautsprechersymbol aus Pfaden; Größe nach Lautstärke).
- **Log**-Texte: „Sage zu {Name}: „…““, „Rufe: „…““, „Höre {Name}: „…““, „Höre {Name} nur undeutlich (Lärm 63 %)“, „Gespräch mit {Name} beendet.“
- Chunkübersicht: unverändert (keine Blasen).

## Arbeitsschritte (je Schritt `npm run check` grün, dann Commit)
1. `speech.mjs` + Tests (Varianten, Platzhalter, Bedingungen, Determinismus).
2. `events.mjs`: Zustellung, Reichweite, Haus, Hindernisse, Lärm + Tests (reine Funktionen mit Stub-`isFree`).
3. Bedürfnisse `social`/`quiet`, Spielstand v3 mit Migration + Tests.
4. Handlungen `talk`/`reply`/`leave`/`hush`, Gesprächsablauf in `brain.mjs`, `ctx.emit`/`ctx.nearby` in `simulation.mjs` + Tests: zwei NPCs nebeneinander führen ein Gespräch bis `farewell` (Log beider), Zeitüberschreitung, „Wie bitte?“ bei hohem Lärm, Determinismus und exaktes Fortsetzen mitten im Gespräch (Export → Import).
5. Dialogleiste, Lautsprecherblase, Log-Texte; `talkiness` aus `world.json`.
6. E2E: Simulation per Test-Hook vorspulen (`vm.sim.step(live)` mehrfach über `document.querySelector('#app')._vnode.component.proxy`, siehe `e2e/follow.test.mjs`), prüfen: Log enthält „Sage“, Dialogleiste erscheint, keine Fehler in der Konsole.
7. Doku: `docs/konzept/03` (Umsetzung Stufe 4: Tabellen wie bei Stufe 2), `02` (Dialogleiste, Blase), `04` (Ereignisse am Schrittende), `05` (Version 3), `docs/fahrplan.md` abhaken, README „Stand“, `CLAUDE.md` Aufbau (`events.mjs`, `speech.mjs`).
8. Screenshot mit Dialogleiste prüfen (Playwright, 390×844), dann Pull Request.

## Fallstricke
- Determinismus: keine Map-Iteration ohne Sortierung, Zufall nur über den `Rng` des jeweiligen NPC; Zustellung in fester Reihenfolge.
- Gesprächspartner können eingefroren werden (Live-Bereich wandert): dann Zeitüberschreitung, kein Fehler.
- Ein NPC kann gleichzeitig angesprochen werden, während er selbst ein Gespräch beginnt: wer schon ein `talk`/`reply`-Ziel hat, antwortet anderen nicht (Log „bin beschäftigt“).
- Lärm nicht doppelt zählen: der eigene Sprechakt erhöht das eigene `noise` nicht.
- Leistung: Zustellung ist O(Ereignisse × NPCs im Live-Bereich) – ausreichend.
