# 0019 – Export and import resume at exactly the same point

- **Status:** accepted
- **Date:** 2026-12-04

## Context
The game runs without a server but should move between devices.

## Decision
The save lives in IndexedDB and can be exported and imported as a file. An import continues exactly where the export stopped, so all random states are saved. Saves survive configuration changes.

## Rationale
The owner can continue on another device without login or sync.

## Alternatives
- Cloud sync: out of scope.
