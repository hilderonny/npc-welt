# Speech, noise, conversations

NPCs never talk directly: a speech act is an event `{ kind, seq, tick, act, speaker, name, target, x, y, inside, home, volume, text, topic, intro, called, place }`, emitted with `ctx.emit` and delivered at the end of the tick (`events.mjs`).

| Rule | Value |
|---|---|
| Range for volume 1/2/3 | 4 / 8 / 14 tiles (Euclidean) |
| House | inside, only residents in the same house hear it; outside, nothing from inside |
| Obstacles | volume −1 per blocking tile on the line (Bresenham) |
| Noise per listener | Σ volume × (range − distance) × 10000 / (3 × range), at most 10000; smoothed: rises by ½ of the difference, falls by 1/16 |
| Not noise | own speech act, addressed to me, from my conversation partner |
| Understanding | chance to miss `min(90, noise % − 40)` %; missed → "Wie bitte?" |
| `heard` | at most 8 entries, processed in the next tick |

## Needs
- `social` rises by 2 + sociability/20 per tick (not asleep), −600 per own speech act, −300 per understood sentence to me.
- `quiet` rises by (noise − tolerance)/4, tolerance (20 + patience/2) %; otherwise −30 per tick (inside −80).

## Actions
| Action | Score | Course |
|---|---|---|
| `talk` | social²/10000 × (50 + sociability)/100 × talkiness/100; needs a partner within 12 tiles, live, awake, not in a conversation, at the same place | partner weighted by proximity, stand beside, 1–3 topic rounds, farewell |
| `reply` | none: rule when greeted (not in a conversation, no physical need ≥ 85 %) | interrupts the current goal |
| `leave` | quiet²/10000 × (100 − patience)/100, only with a noise centre | 10–15 tiles away from it, stand 10–20 ticks |
| `hush` | quiet²/10000 × courage/100, at most every 20 ticks | loud call without target |

## Conversation
State lives in the goal and is saved.

- Initiator `greet` → `greet_back` → topic (`ask_activity`, `smalltalk`, `tell_need` from 50 % need; a topic repeats only when no other is left) → answer (`answer_activity`, `smalltalk_reply`, `comment_need`, about hunger also `tell_food`, see `food.md`) → … → `farewell` from both.
- Speaking time `speechTicks(text)`: 14 characters per second. The answer starts 3–5 ticks after its end (0036); at least 6 ticks between own speech acts.
- After the farewell an NPC stands still until it is said; the initiator also waits for the answer.
- Timeout after the own sentence ends: 12 ticks (initiator), 20 (answering NPC).
- Partner further than 3 tiles away or at another place → conversation ends.
- "Wie bitte?" → repeat the last sentence louder (volume at most 3).
- Called to be quiet: patience ≥ 50 → speak more quietly, else stop.
- Mutual greeting: whoever has greeted and has the smaller id leads.
- Walk to the partner: at most 120 ticks, three new attempts.

### Names
`intro` = the speaker says the own name, `called` = name used for the target or `null`. `goal.partnerName` is what the NPC believes (`null` = unknown). The dialogue bar shows real names, because it is the view of the observer.

- Partner unknown, or just introduced to → `greet`/`greet_back` with `intro`.
- Initiator receives an `intro` without having said the own name → `introduce`, answered by `introduce_reply`; no topic round.
- Called by a wrong name in a greeting or answer → `correct_name` instead of the next sentence, answered by `introduce_reply` if the initiator corrects.
- An understood `intro` to me stores the name, also while busy; a missed one does not.

## Templates (`speech.mjs`)
- Per act at least 4 variants without a condition, plus variants with one: bad mood (mean of all needs ≥ 60 %), trait from a value, need.
- A variant with `{name}` is an introduction and used only with `intro`; `{target}` only when the name is known. Several conditions must all hold.
- Placeholders `{name}`, `{target}`, `{called}`, `{need}`, `{activity}`, `{place}`, `{direction}`, `{village}`. German, informal village tone.

Talkiness: `app/config/world.json` → `"speech": { "talkiness": 100 }` (percent).
