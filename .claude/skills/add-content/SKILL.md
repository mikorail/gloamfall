---
name: add-content
description: Add a monster, item, dungeon feature, job, screen or key to Gloamfall without breaking saves or determinism.
---

# Add content

| Adding | Touch | Watch for |
|---|---|---|
| Monster | `monsters.ts` (`MONSTERS`, `POOLS`), painting family in `liveries.ts` | `battle.ts` `armed`/`kin` patterns decide roles and feuds |
| Fight rule | `battle.ts`, then `game/combat.ts` or `game/skirmish.ts` | keep the rule pure and test it |
| Dungeon feature | `prefabs.ts` with its own seeded stream | never reorder `ents`; keep every stair and monster reachable |
| Tile | `types.ts` `T` and `isSolid`, `tex.ts`, `render.ts` `build()` | saves store tile indices as overlays |
| Saved state | `state.ts` interface, default, and the clear-out in `load()` | old saves must still load |
| Screen | `screens/*.ts`, re-export in `screens.ts` | add it to `smokeTest` |
| Key | `game/input.ts`, help text in `keys.ts`, quick wheel if wanted | check the code is free |
| Game method | the matching `<name>Methods` object in `game/` | a new object needs the type and `Object.assign` lines in `game.ts` |

Then run the `verify` skill and add a line to `CLAUDE.md` if the module map changed.
