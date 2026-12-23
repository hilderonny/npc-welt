# 0012 – Work on a branch with a pull request per session

- **Status:** superseded by 0029
- **Date:** 2026-12-23

## Context
The template asks for the branching mode at project start (0009). npc-welt was never asked, but all work since the start went through pull requests that the owner merged.

## Decision
Each session works on one branch and opens a pull request; the owner merges. A merge to `main` publishes to GitHub Pages.

## Rationale
Keeps the practice so far, and the owner sees a change before it goes live.

## Alternatives
- Push directly to `main`: less overhead for a single owner, but every push is published at once.
