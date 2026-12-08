# Agent guide

Gloamfall is a browser RPG: TypeScript, Three.js, Vite. Read [CLAUDE.md](CLAUDE.md) for the module map and [docs/DESIGN.md](docs/DESIGN.md) for the reasoning before changing code.

## Check your work

```bash
npm run check
```

```bash
npm test
```

```bash
npm run build
```

For anything visible, also run the smoke walk: see `.claude/skills/verify/SKILL.md`.

## Rules

- No features that call an AI-model API.
- Do not commit or push unless asked. Never force-push.
- Keep saves loading: new state fields need a default and a line in `load()`.
- Keep generated content reproducible: seed it, and never shift existing dungeon entity indices.
- Delete `public/__tmp_*` files before building.
- This repository is public: no secrets, personal data or local file paths.
