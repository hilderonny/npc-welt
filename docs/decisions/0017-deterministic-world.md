# 0017 – The world is generated deterministically from a seed, with overrides

- **Status:** accepted
- **Date:** 2026-12-04

## Context
The world is potentially unlimited and must look the same on every device.

## Decision
Everything generated follows from seed + coordinates, using an own hash and integer arithmetic. Configuration files override single villages and NPCs by id. Only seed and deviations are stored, never generated tiles.

## Rationale
Same seed gives exactly the same content on every platform, and saves stay small.

## Alternatives
- `Math.random()` or floating point in the generator: not reproducible.
