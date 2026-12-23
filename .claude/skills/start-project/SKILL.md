---
name: start-project
description: Start a new project from this template - develop the idea in dialogue with the owner, structure it, then write docs/spec.md and fill the placeholders in CLAUDE.md. Use when CLAUDE.md still contains <placeholders>, or when the owner describes a new project idea or wants to rework the project's goal and scope.
---

# Start a project

The owner brings an idea, not a specification. Ask, propose, structure; the owner decides, you write.

1. If `CLAUDE.md` has no placeholders left, the project is already started: change only what the owner asks for and skip to step 5.
2. Let the owner describe the idea in their own words (German), without a questionnaire.
3. Work through the topics below, **one topic per round**, at most four questions per round, each with options or a recommendation. Skip what is already answered.
   - **Purpose:** who uses it, for what problem.
   - **Functions:** propose a list, including useful things not mentioned; mark the smallest useful version.
   - **Boundaries:** what is explicitly not built (accounts, server, sync …).
   - **Data and platform:** where it runs, what is stored where, offline, devices; published on GitHub Pages or not (0008).
   - **Technology:** one stack with reasons and its cost in complexity; the owner confirms.
   - **Working mode:** push directly to `main` or branch with pull request (0009).
   - **Stages:** milestones that each end in something usable; M1 is the smallest runnable skeleton.
4. Name contradictions, risks and simpler alternatives; recommend. After each round write the result into `docs/spec.md` (German, its headings); show the owner a short summary.
5. When the owner agrees with the spec, write the rest:
   - `CLAUDE.md`: title, goal, commands, branching line in "Workflow", "Do not build", project rules. Stay within the limit.
   - `docs/decisions/`: one `accepted` file per choice, with context, reason and rejected alternatives; index row.
   - `docs/status.md`: every stage and idea a row before `LL` (0005, 0006); remove "Project not started yet".
   - GitHub Pages: deploy job from `docs/meta/github-pages.md`, and a row "Link the project from hilderonny.github.io" (state `idea`, separate session) (0008).
   - `docs/glossary.md`: domain terms that will become identifiers.
   - `README.md`: short German project description instead of the template text.
   - `package.json`: project `name`.
6. `npm run check` (fails if placeholders remain in `CLAUDE.md`), commit, push.
7. Do not write code or scaffolding; that is M1. Tell the owner the next sentence: "Plane M1".
