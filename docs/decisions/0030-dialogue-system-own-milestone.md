# 0030 – The dialogue system is its own milestone right after M5

- **Status:** accepted
- **Date:** 2026-12-23
- **Note:** food and discoveries come before the dialogue system (0039); asking for food already comes with M13 (0040)

## Context
0028 left open whether the dialogue system is built as part of M5 (memory and learning).

## Decision
- Order: memory and learning (M5), dialogue system (M12), skills (M6). M12 keeps its own number so that existing references to M6–M11 stay valid; the row order counts (0005).
- M5 stores knowledge in a form dialogues can use: who or what, where, when, learned from whom.
- Conversations that carry knowledge start with M12, not with M5 (changes 0026 in this point).

## Rationale
M5 is already full. Dialogue needs memory, memory does not need dialogue, and each can be checked on its own. Skills learned by explanation can build on dialogue.

## Alternatives
- Dialogue as part of M5: conversations with content one milestone earlier, but too much for one session.
