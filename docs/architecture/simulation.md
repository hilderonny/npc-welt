# Simulation

- **Tick:** `TICK_MS` = 250 ms, 4 per second. Game time counts ticks only. Walking: one tile per `WALK_TICKS` = 2 ticks.
- **Pause** while the page is hidden; nothing is caught up. The global view simulates nothing.
- **Live area:** the chunk under the screen centre and its 8 neighbours (`liveArea`). NPCs outside keep their state; whoever walks to the border stops there.
- **Activation:** residents of a village are created when a chunk of its region becomes live (at the front door, needs preset randomly). Only then do they enter the save.
- **Plants** grow at the start of a tick, only in live chunks (`food.md`).
- **Order:** NPCs are processed sorted by id; never iterate a map unsorted.
- **Events:** collected during a tick, delivered after all NPCs. Between two ticks nothing is in transit, so the save needs no event list. Only live, awake NPCs hear.
- **Randomness:** one `Rng` per NPC; its state is saved.
- **Determinism:** same save + same sequence of live areas → same course.
- **Cost:** delivery is O(events × live NPCs). The simulation runs in the main thread; moving it to a web worker is M7.
- If a tick throws, the simulation stops with a message; controls and drawing keep running.
