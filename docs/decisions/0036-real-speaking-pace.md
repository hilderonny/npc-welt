# 0036 – Conversations at real speaking pace with time to read

- **Status:** accepted
- **Date:** 2026-12-23

## Context
Answers came after about 1 second whatever the length of the sentence; the owner could not follow a conversation.

## Decision
- A sentence takes as long as saying it. The partner answers after its end plus about 1 second.
- The dialogue bar stays with one conversation until it is over; other sentences are only in the log.
- Assumptions: 14 characters per second; noise fades half as fast (1/16 instead of 1/8 per tick).

## Rationale
Display and behaviour stay in step. A conversation takes about 18 seconds instead of 6. With the old fading, calls for quiet and leaving because of noise disappeared almost completely, against 0027; with 1/16 they are about as frequent as before (four worlds, 80,000 ticks each).

## Alternatives
- Speaking pace without the pause to read: still hard to follow.
- Slowing down only the display: it lags behind the figures or skips sentences.
