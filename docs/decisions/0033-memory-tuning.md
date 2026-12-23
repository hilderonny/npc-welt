# 0033 – Memory fades faster and nameless faces can be mixed up

- **Status:** assumption
- **Date:** 2026-12-23

## Context
With the numbers proposed in `plans/M5a-memory.md`, no mix-up happened in 100,000 ticks in each of six worlds, and almost nothing was forgotten. 0031 wants both to be observable.

## Decision
- What is not refreshed keeps 70 % per sleep instead of 85 %.
- A face that was seen but has no name can still be mistaken for a similar, faded person. Only an exact look **with** a name excludes a mix-up.
- While mixed up, experiences are booked on the person the NPC believes to see. The correction stores the true look and name.

## Rationale
Measured over 50,000 ticks in three worlds: 0 to 3 mix-ups per village, so they stay rare; larger villages show more. NPCs usually see a stranger before talking, so without the second rule the stranger's face would nearly always block the mix-up.

## Alternatives
- Mix-ups up to strength 4000: more of them, but then two dots would also need "Name?" (0032).
- Only fading faster: hardly any mix-ups.
