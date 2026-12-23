---
name: plan-milestone
description: Plan one milestone together with the owner and write it to plans/Mx-<name>.md so that a fresh session can implement it without questions. Use when the owner wants to plan a feature, stage or milestone. Argument: milestone id and short name, e.g. "M3 export".
---

# Plan a milestone

1. Read `docs/status.md`, `docs/decisions/README.md` (and the decisions the milestone touches), `plans/README.md` and the parts of `docs/spec.md` the milestone touches. Read code only where the plan depends on it.
2. Clarify with the owner. Ask all open questions in **one** round, each with a recommended answer, so the owner can reply briefly. Ask only what changes the plan.
3. The milestone changes what users see → mockups first (decision 0010): draw example screens (light and dark if the app has both), show them, revise until the owner approves. Store the approved images and the code that drew them in `plans/Mx-mockups/`.
4. Check the size: it must fit into one session. Otherwise propose a split (Mxa, Mxb).
5. Write `plans/Mx-<name>.md` from the template in `plans/README.md`. Every answer of the owner becomes a row in "Decisions"; approved mockups are named there as binding. Name files, data shapes and tests concretely.
6. Decisions that outlive the milestone get a file in `docs/decisions/` (status `accepted`, with the alternatives discussed) and an index row.
7. Add or update the milestone row in `docs/status.md` (state `planned`, link to the plan).
8. `npm run check`, commit. Do not start implementing; tell the owner the sentence that starts it.
