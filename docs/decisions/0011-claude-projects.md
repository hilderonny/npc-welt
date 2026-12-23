# 0011 – Claude projects: the repository is the source

- **Status:** accepted
- **Date:** 2026-12-22

## Context
Zehnfinger moved from single sessions to a Claude project: a project chat, one thread per task, a shared project memory and shared project files. Agreements first landed in the project memory, where repository sessions do not see them.

## Decision
- Everything binding for the project (decisions, plans, mockups, status) is written to the repository.
- Claude's project memory holds at most pointers into the repository and preferences of the owner that are not project rules.
- Project files are for exchange (drafts, screenshots for the owner); what a later session needs moves into the repository.
- One thread per milestone, like one session per milestone (0007).

## Rationale
Only the repository reaches every session, including sessions outside the project.

## Alternatives
- Agreements in project memory: invisible to repository sessions, drift from the docs.
