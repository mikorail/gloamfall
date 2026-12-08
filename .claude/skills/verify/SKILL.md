---
name: verify
description: Check a Gloamfall change end to end (types, tests, build, in-browser smoke walk). Use after editing game code and before calling work done.
---

# Verify

1. `npm run check` — no output means no type errors.
2. `npm test` — all must pass.
3. `npm run build` — must succeed. Remove any `public/__tmp_*` first.
4. For anything visible or audible:
   - start the dev server (`scripts/dev.sh`, port 5196) and open it;
   - start a new game, press `F2`, run `smoke`, wait about half a minute;
   - expect an empty `failures` list, then reload (the smoke walk mutes saving).
5. Look at the changed feature itself. `F2` also has `town`, `wild`, `dungeon`, `spawn`, `tp`, `hour`, `gold`, `heal`.
6. Close the browser tab afterwards; the game keeps playing sound.

Notes:
- `window.game` is exposed for console probing.
- The game does not update while a panel is open, and a hidden tab draws only a few frames a second: wait before judging a screenshot.
- Report what was not checked (balance, sound by ear, gamepad).
