# 0008 – Hosting is asked at the start; Pages projects get a deploy job and a link

- **Status:** accepted
- **Date:** 2026-12-22

## Context
Zehnfinger deploys to GitHub Pages; the template had only a comment about a deploy job. Not every project runs on Pages. The owner links his Pages projects from `hilderonny/hilderonny.github.io`.

## Decision
- `/start-project` asks whether the project is published on GitHub Pages.
- Only then: add the deploy job from `docs/meta/github-pages.md` to `.github/workflows/check.yml`, and add a milestone row (state `idea`) "Link the project from hilderonny.github.io" for a separate session.
- Other projects keep the check-only workflow.

## Rationale
A ready job saves rediscovering the setup; asking first keeps it out of projects that do not need it. A row is enough as a reminder; the link is a small task in another repository.

## Alternatives
- Deploy job always in the template: wrong for non-Pages projects.
- Link the project during `/start-project`: mixes repositories in one session.
