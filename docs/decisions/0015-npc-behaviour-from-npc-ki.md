# 0015 – NPCs follow the basic ideas of npc-ki, without a language model

- **Status:** accepted
- **Date:** 2026-12-04

## Context
The owner's earlier project `hilderonny/npc-ki` has a concept for NPC behaviour.

## Decision
Take over the ideas, not code or formats (binary format, word hashes, text configuration): utility scoring with weighted randomness, goals with minimum duration, perception only through events of the world, speech from templates, memory and learning. No language model.

## Rationale
Memory and learning are the purpose of the simulation.

## Alternatives
- Port the implementation of npc-ki: rejected, only its ideas are wanted.
