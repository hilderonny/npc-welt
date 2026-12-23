# 0028 – NPCs use a simple inner language, shown as full sentences

- **Status:** accepted
- **Date:** 2026-12-23
- **Note:** built as its own milestone M12 (0030)

## Context
So far spoken sentences are decoration: listeners react to the speech act, not to the content. The owner wants a simple dialogue system in which conversations carry knowledge.

## Decision
- Internally NPCs speak a minimal language ("Hulk-Sprache"): "Wo Alma" / "Alma Feld".
- The user sees complete German sentences in which the internal words are **bold**.
- NPCs do not lie. Wrong answers caused by outdated knowledge are fine.

Not built yet. Requirements: `docs/spec.md`, section "Dialogsystem".

## Rationale
Full sentences look friendlier, and the bold words still show what the NPCs really exchange.

## Alternatives
- Show the inner language as it is: honest, but loses the friendly village tone.
- A neural network: a rule set is probably enough (assumption of the owner).

## Open proposals (by Claude, not confirmed by the owner)
- Persons and places first, objects later.
- The shown sentence claims no more than the internal words; inflected forms are bold too.
- Fixed sentence patterns and three word classes.
- Motives, triggers and reactions for dialogues, e.g. an NPC searches for someone and asks.
