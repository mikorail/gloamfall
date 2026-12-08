---
name: art-sheets
description: Turn a generated 4×4 art sheet into game sprites and wire them in. Use when new painted art arrives.
---

# Art sheets

1. Prompts and rules for sheets are in `docs/ART_PROMPTS.md`.
2. Cut a sheet: `scripts/slice-sheet.sh <sheet> <prefix> [first] [grid]` → `public/assets/<prefix>_NN.webp`.
3. Wire it in:
   - creatures: a family in `liveries.ts`;
   - townsfolk: `FOLK_ART` in `folk.ts`; heads in `doll.ts` `HEADS`;
   - animals, vehicles, roadside, distant giants: the `*_READY` lists in `fauna.ts`, `roadlife.ts`, `scenery.ts`.
4. Check in game with Esc → Art gallery; mark bad cuts and pink leftovers.
