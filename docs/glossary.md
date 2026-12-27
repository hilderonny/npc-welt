# Glossary

German domain term ↔ identifier ↔ UI label. Add a row whenever a new domain term gets an identifier.

| German term | Identifier | UI label | Meaning |
|---|---|---|---|
| Startwert | `seed` | – | number the whole world is generated from |
| Schritt | `tick` | Schritt | simulation step of 250 ms |
| Kachel | tile | – | 16×16 px cell of the world |
| Kachelsatz | `tileset` | – | all drawn tiles, generated (0041) |
| Übergangskachel | `quarterCase`, `autoLayer` | – | tile whose rim depends on its neighbours |
| Chunk | chunk (`cx`, `cy`) | – | 64×64 tiles |
| Region | region (`rx`, `ry`) | – | 3×3 chunks, at most one village |
| Dorf | `village:rx:ry` | village name | |
| Dorfschild | `sign` | village name, Einwohner | signpost, lists the residents (0037) |
| Bewohner | resident, `npc:rx:ry:i` | first name | fixed traits of an NPC |
| Live-Bereich | `liveArea` | – | chunks that are simulated |
| Handlung | `ACTIONS` | see `label` there | what an NPC can choose |
| Ziel | `goal` | – | chosen action in progress |
| Durst, Hunger, Müdigkeit | `thirst`, `hunger`, `fatigue` | same as term | physical needs |
| Geselligkeit | need `social`, trait `sociability` | Geselligkeit | |
| Ruhebedarf | `quiet` | Ruhebedarf | high = disturbed |
| Lärm | `noise` | Lärm | 0–10000 per listener |
| Neugier, Geduld, Mut | `curiosity`, `patience`, `courage` | same as term | personality 0–100 |
| Nahrung | `Food`, `PLANTS` | Beeren, Kräuter, Feld | plants that are eaten and regrow |
| Essen, Essen suchen | `eat`, `search` | same as term | with and without a known food place |
| Hörensagen | `from`, kind `told` | von … gehört | place known from others |
| Sprechakt | `act` (`ACTS`) | – | kind of utterance |
| Hulk-Sprache | inner language (0028) | bold words | minimal language NPCs use internally |
| Gesprächigkeit | `talkiness` | – | factor in percent |
| Zur Ruhe mahnen | `hush` | Zur Ruhe mahnen | loud call for quiet |
| Denkblase, Lautsprecherblase | thinking bubble, speaker bubble | – | drawn above the head |
| Dialogleiste | `dialog` | – | sentence of a visible conversation |
| Detailansicht | `detail` | – | lower half of the screen; landscape: right side (0034) |
| Kurzzeitgedächtnis | `memory.short` | Noch nicht verarbeitet | experiences since the last sleep |
| Langzeitgedächtnis | `memory.persons`, `memory.places` | Personen, Orte | with strength, shown as dots |
| Wiedererkennen | `recognise` | – | by look, can be a mix-up |
| Verarbeiten im Schlaf | `consolidate` | Im Schlaf verarbeitet | strengthen, fade, forget |
| Gedankenprotokoll | `log` | Gedanken | plain-text log per NPC |
| Spielstand | save | Spielstand | |
