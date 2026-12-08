---
title: Canceling wizard Back must restore the same history entry
author: Mahdy
date: 2026-12-08
branch: main
id: l-917ffded
scope: repo
status: active
src: agent
touches:
  - js/pages/inventories/production-planning-form.js
  - scripts/planning-draft-check.mjs
---

## Decided
Gate hash changes before the router tears down a dirty Planning wizard. Track the rendered entry and the browser's destination so Keep Editing can restore the history cursor. Leave the form mounted so it retains selections and lane calculations. Wait for a save already in flight before deciding whether any edits are still unsaved.

## Tried and ruled out
Replacing the URL of the Back destination on cancel would overwrite the list entry and break the next Back or Forward. Re-rendering the Planning wizard at its original route would reload saved form data and lose the edits the user chose to keep.

## Watch out
The first Save Draft changes the URL from add to edit without a render. If the browser has already moved to another entry, defer that URL update to when the draft entry is revisited. Allow Back and Forward to retain both the list and draft entries.

In the code: js/lib/hash-navigation.js tracks entries, js/pages/inventories/production-planning-form.js owns dirty state and save lifecycle, and scripts/planning-draft-check.mjs drives Back, Forward, and a delayed first draft save.
