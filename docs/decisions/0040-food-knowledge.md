# 0040 – Food is scarce, unknown at first, and hungry NPCs can ask for it

- **Status:** accepted
- **Date:** 2026-12-27

## Context
0038 brings food into the world. Open were its amount, what NPCs know at the start, and how knowledge spreads before the dialogue system (M12).

## Decision
- Fields alone do not feed a village; with bushes and herbs it is just enough.
- At the start NPCs know no food place, not even the field. They discover food by looking around, or are told: "Ich habe Hunger" – "Geh nach Norden, da gibt es was zu essen."
- This one exchange comes with M13. All other conversations that carry knowledge stay in M12 (changes 0030 in this point).
- Fields and bushes belong to everyone.
- Food plants are drawn with the new tile set, so M13 comes after the graphics rebuild.

## Rationale
Scarcity makes searching, and later watering, worthwhile. Unknown food makes discovery and conversation useful from the first minute.

## Alternatives
- The field is known from the start (Claude's proposal): less to discover.
- Food by discovery only until M12: talking stays without use for longer.
