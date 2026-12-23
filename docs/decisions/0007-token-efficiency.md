# 0007 – Token efficiency: quiet checks, one session per milestone, targeted subagents

- **Status:** accepted
- **Date:** 2026-12-22

## Context
From Zehnfinger (its decision 0030): the largest waste was full test output on every commit; subagents by default re-read files and cost more tokens in a small codebase.

## Decision
- Checks print little when green and only failures when red (for `node --test`: `--test-reporter=dot`).
- One session per milestone; `docs/status.md` carries the state between sessions.
- Subagents only for the review at the end of a milestone (`/code-review` in `/implement-plan`) and for research across many sources.

## Rationale
Quiet output and fresh sessions save context without extra cost; a fresh-eyes review is worth its tokens once per milestone.

## Alternatives
- Subagents by default for searching, tests and review: more tokens and time.
- No subagents at all: loses the review.
