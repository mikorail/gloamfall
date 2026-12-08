# Design

## Pillars

1. **A world bigger than one play-through.** Breadth comes from seeds and imported world data, not hand-placed content.
2. **The same place is the same place.** Anything generated is reproducible from a seed; only what the player changed is saved.
3. **One look.** A single pixel grain across painted and code-drawn art.
4. **Runs from static files.** No server, no account, no AI-model calls.

## Shape

```
          world data (procedural or imported)
                        │
   overworld ─ town ─ interior ─ wilderness ─ dungeon     generators: pure, seeded
                        │ GameMap + entities
                     Game (loop, collision)
                        │ mixins in game/*.ts
          ┌─────────────┼──────────────┐
        View          ui/screens      audio
     (Three.js)         (DOM)       (WebAudio)
                        │
                 S (state) → save → IndexedDB
```

## Decisions

| Decision | Why | Cost |
|---|---|---|
| `Game` behaviour split into method objects mixed into the prototype | keeps files small without passing the game around | typing relies on `this: Game`; a method must be in the right object |
| Rules as pure modules (`battle.ts`, `lairs.ts`, `feel.ts`, `faith.ts`) | testable without a browser | game files have to wire them in |
| Dungeon floors regenerated on entry; saves hold overlays | small saves, no stale maps | generators must never reorder entity indices |
| Fixed world fields stored once, apart from saves | imported worlds are large | those fields must not change at runtime |
| Tiles drawn from atlas pages as instanced chunks | thousands of tiles in few draw calls | new textures go through the atlas |
| Bounded texture caches (`lru.ts`) | long sessions do not grow without limit | evicted art is redrawn |
| Art and sound mostly generated in code | little to download, endless variety | painted sheets are needed where code looks poor |

## Invariants

- New dungeon entities are appended after existing random draws; extra features use their own seeded stream.
- A new `GameState` field is also cleared in `load()`.
- Anything varying a wilderness tile uses world coordinates, not window coordinates.
- A new living thing in the wild is carried across window redraws in `game/streaming.ts`.
- A new area or screen is added to `smokeTest` in `debug.ts`.

## Testing

Pure rules and generators are covered by `tests/`. Everything that draws is covered by the smoke walk (`F2`, then `smoke`), which visits each area and screen and reports failures.

## Open directions

See the unticked items in [ROADMAP.md](../ROADMAP.md).
