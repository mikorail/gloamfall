---
inclusion: always
---

# Structure

- `src/game.ts` holds state, loop and collision; behaviour lives in `src/game/*.ts` method objects.
- `src/screens/*.ts` are the panels; `screens.ts` only re-exports them.
- Pure rules and generators sit directly in `src/`.

Module map and invariants: #[[file:CLAUDE.md]]
