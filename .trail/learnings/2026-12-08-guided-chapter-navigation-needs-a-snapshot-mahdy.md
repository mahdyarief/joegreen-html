---
title: Guided chapter navigation needs a snapshot to keep setup changes
author: Mahdy
date: 2026-12-08
branch: main
id: l-e7317c4f
scope: repo
status: active
src: agent
touches:
  - js/tour/tour.js
  - js/tour/journeys.js
  - js/tour/bc-mapping-chapters.js
  - scripts/journeys-check.mjs
  - docs/plan/guided-journey/engine.md
---

## Decided
Carry the mock snapshot through the guided master-data sequence and its first order chapter. A standalone entry still opens the staging sample. This makes changes to standard lengths, density, and imported variants observable in the same walkthrough.

## Tried and ruled out
Following the next-chapter links looked correct, and every chapter passed by itself. The browser chain reached Create Order with the seed settings because next alone carries playback and navigation. It does not request a data snapshot.

## Watch out
Check values after the actual Next chapter page loads. Opening the target scenario directly intentionally resets its data. Preserve existing context handoffs in the order and repacking walkthroughs.

Once a chain carries state, a scenario that deletes a seeded Product Master to simulate a new arrival also carries that deletion forward. Stage an unlinked BC item for the recovery example so the original Product Master ID still resolves for its stock rows.

In the code: Journey 0 uses carryState in js/tour/journeys.js. continueChapter in js/tour/tour.js saves the one-time snapshot. node scripts/journeys-check.mjs --master-data-chain checks the complete handoff.
