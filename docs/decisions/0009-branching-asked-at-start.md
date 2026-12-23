# 0009 – Branching is asked at the start

- **Status:** accepted
- **Date:** 2026-12-22

## Context
Zehnfinger pushes directly to `main` (its decision 0014) because one owner works on one line and merging pull requests was overhead. Other projects may want pull requests.

## Decision
`/start-project` asks: push directly to `main`, or a branch with a pull request per session. The answer becomes a project decision and one line in the "Workflow" section of `CLAUDE.md`; direct push overrides a branch name the session environment assigns.

## Rationale
The choice depends on the project and its people; written once, no session has to guess.

## Alternatives
- Always `main`: risky with several people.
- Always pull requests: overhead for a single owner.
