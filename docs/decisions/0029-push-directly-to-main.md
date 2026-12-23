# 0029 – Work directly on `main`

- **Status:** accepted
- **Date:** 2026-12-23

## Context
0012 assumed a branch with a pull request per session. The owner decided otherwise when merging the first pull request after the template was adopted.

## Decision
All sessions commit and push directly to `main`, without branches or pull requests. This overrides a branch name the session environment assigns. Supersedes 0012.

Every push publishes to GitHub Pages after a green check. So before pushing: `npm run check`, and `npm run test:e2e` after changes in `app/`.

## Rationale
Not recorded when the decision was made.

## Alternatives
- Branch with a pull request per session (0012): the owner sees a change before it goes live, but has to merge each one.
