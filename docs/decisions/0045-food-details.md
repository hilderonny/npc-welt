# 0045 – Details of food beyond the plan

- **Status:** assumption
- **Date:** 2026-12-27

## Context
The plan M13 left some cases open; others showed up in long runs. Its numbers were kept.

## Decision
- NPCs look over bushes: a bush blocks the way, not the sight of food.
- Trees inside a village stay; bushes and herbs only use tiles without a tree. No wild plants inside the village area besides the counted ones.
- An unreachable food place is skipped for 600 ticks like an empty one, also when it is seen again.
- An `empty` experience does not strengthen a place.
- Food places keep up to 8 of the 20 short-term entries, otherwise a talkative village forgets them at once.
- Sleeping counts as an experience at home; since nobody eats at home any more, NPCs would forget it.
- Whoever searches asks at most every 200 ticks.

## Rationale
Each rule removes an endless loop or visible nonsense found in simulated villages.

## Alternatives
- A larger short-term memory: changes how persons are remembered (0033).
