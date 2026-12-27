# Decisions

One file per decision: `NNNN-short-title.md` (four digits, no gaps, never renumbered). This index lists every file with its status; `tests/meta.test.mjs` checks both.

## Format
```markdown
# NNNN – <title>

- **Status:** accepted | assumption | superseded by NNNN
- **Date:** YYYY-MM-DD

## Context
## Decision
## Rationale
## Alternatives
```

- `accepted` = decided by the owner, binding.
- `assumption` = made by Claude while implementing; the owner may overturn it (then a new file replaces it).
- A changed decision gets a new file; the old one is kept with `Status: superseded by NNNN`. Never rewrite an accepted decision; add a `Note:` line pointing to the newer one.

## Index
| No. | Title | Status |
|---|---|---|
| [0001](0001-development-model-opus.md) | Development model is Claude Opus | accepted |
| [0002](0002-instruction-size-limits.md) | Size limits for instructions, enforced by test | accepted |
| [0003](0003-start-project-dialogue.md) | New projects start with `/start-project` in dialogue | accepted |
| [0004](0004-one-file-per-decision.md) | One file per decision with context and alternatives | accepted |
| [0005](0005-milestones-as-only-work-list.md) | Milestone table is the only work list | accepted |
| [0006](0006-lessons-learned-milestone.md) | Lessons learned is always the last milestone | accepted |
| [0007](0007-token-efficiency.md) | Token efficiency: quiet checks, one session per milestone, targeted subagents | accepted |
| [0008](0008-hosting-asked-at-start.md) | Hosting is asked at the start; Pages projects get a deploy job and a link | accepted |
| [0009](0009-branching-asked-at-start.md) | Branching is asked at the start | accepted |
| [0010](0010-mockups-for-ui-milestones.md) | UI milestones are planned with mockups stored in the repository | accepted |
| [0011](0011-claude-projects.md) | Claude projects: the repository is the source | accepted |
| [0012](0012-branch-and-pull-request.md) | Work on a branch with a pull request per session | superseded by 0029 |
| [0013](0013-adopt-project-template.md) | Structure and process follow the template kiprojektvorlage | accepted |
| [0014](0014-observer-only.md) | The user only observes; the world changes only on request | accepted |
| [0015](0015-npc-behaviour-from-npc-ki.md) | NPCs follow the basic ideas of npc-ki, without a language model | accepted |
| [0016](0016-no-day-night-no-catch-up.md) | No day/night cycle; a closed app is a pause | accepted |
| [0017](0017-deterministic-world.md) | The world is generated deterministically from a seed, with overrides | accepted |
| [0018](0018-live-area-frozen-outside.md) | Only the visible chunk and its neighbours are live | accepted |
| [0019](0019-exact-resume-from-save.md) | Export and import resume at exactly the same point | accepted |
| [0020](0020-three-zoom-levels-by-button.md) | Three zoom levels with two buttons | accepted |
| [0021](0021-vue-without-build-canvas.md) | PWA with Vue 3 without a build step, world on Canvas | accepted |
| [0022](0022-kenney-graphics-in-layers.md) | Graphics from Kenney packs, figures from layers | superseded by 0041 |
| [0023](0023-houses-without-interior.md) | Houses are shown from outside only | accepted |
| [0024](0024-detail-view-lower-half.md) | The detail view covers the lower half of the screen | accepted |
| [0025](0025-parchment-theme.md) | Controls in a parchment pixel theme with the font VT323 | accepted |
| [0026](0026-speech-display-and-topics.md) | Speech: topics without memory, dialogue bar, medium talkiness | accepted |
| [0027](0027-noise-is-wanted.md) | NPCs may talk at the same time; coping with noise is learned | accepted |
| [0028](0028-simple-inner-language.md) | NPCs use a simple inner language, shown as full sentences | accepted |
| [0029](0029-push-directly-to-main.md) | Work directly on `main` | accepted |
| [0030](0030-dialogue-system-own-milestone.md) | The dialogue system is its own milestone right after M5 | accepted |
| [0031](0031-memory-first-learning-second.md) | M5 is split; NPCs know only their household at first | accepted |
| [0032](0032-detail-view-tabs.md) | Detail view with three tabs, memory strength as dots | accepted |
| [0033](0033-memory-tuning.md) | Memory fades faster and nameless faces can be mixed up | accepted |
| [0034](0034-landscape-layout.md) | Landscape: header top left, detail view on the right in full height | accepted |
| [0035](0035-two-tabs.md) | Detail view with two tabs, thoughts below the state | accepted |
| [0036](0036-real-speaking-pace.md) | Conversations at real speaking pace with time to read | accepted |
| [0037](0037-signpost-lists-residents.md) | The signpost lists the residents of its village | accepted |
| [0038](0038-food-and-discoveries.md) | Activities grow out of need: real food and discoveries by combining | accepted |
| [0039](0039-order-food-first.md) | Food first, then discovering, then passing on | accepted |
| [0040](0040-food-knowledge.md) | Food is scarce, unknown at first, and hungry NPCs can ask for it | accepted |
| [0041](0041-own-tile-set-snes-style.md) | Own tile set in the style of 16-bit adventure games | accepted |
| [0042](0042-global-level-as-tile-map.md) | Global level is a map of tiles | accepted |
| [0043](0043-cached-ground-two-canvases.md) | Cached pictures with still objects, two canvases | assumption |
| [0044](0044-figure-colours.md) | Colours and steps of the figures beyond the plan | assumption |
| [0045](0045-food-details.md) | Details of food beyond the plan | assumption |
