---
title: Guided dropdowns need their own layer to keep Next clickable
author: Mahdy
date: 2026-12-08
branch: main
id: l-f4a28117
scope: repo
status: active
src: agent
touches:
  - js/tour/tour.js
  - scripts/journeys-check.mjs
  - js/components/modal.js
---

## Decided
Keep the guided card inside the active dropdown in the DOM so outside-click handlers still recognize clicks as part of the dropdown. Promote the guide to a native popover while its parent dropdown is open. In active dropdowns and dialogs, outline the target and position the guide beyond the panel when the viewport has room.

## Tried and ruled out
The existing fixed host with a high z-index still clipped at the dropdown's scrolling boundary. The automated Next test succeeded before the repair because HTMLElement.click bypassed visual hit-testing.

## Watch out
For guide defects, check the actual control under its coordinates using elementFromPoint or browser pointer events. Basecoat centers a fixed child of the native dialog, so its visible panel owns the width and provides the geometry for positioning the guide.

The complaint report inserts rows under a hidden container while it loads. A scroll attempted on insertion has no layout box, so wait for the container to become visible before scrolling and keep the guide within the viewport.

In the code: js/tour/tour.js mounts and positions the host. js/components/modal.js assigns width to the panel. scripts/journeys-check.mjs --next 1.28 1.29 1.30 1.31 checks the replacement guide, choices and review controls.
