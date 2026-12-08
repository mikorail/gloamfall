# Invariants

- Never shift dungeon entity indices; new random features take their own seeded stream.
- New state fields need a default and a line in `load()`.
- Fixed world fields (see `worldsave.ts`) are not changed at runtime.
- Wilderness variation uses world coordinates.
- Texture caches stay bounded.
- No AI-model API calls.
