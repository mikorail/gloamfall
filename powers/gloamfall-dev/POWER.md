---
name: "gloamfall-dev"
displayName: "Gloamfall development"
description: "How to change, verify and extend the Gloamfall browser RPG without breaking saves or seeded generation."
keywords: ["gloamfall", "dungeon", "wave", "roadmap", "smoke test", "art sheet", "monster", "save"]
---

# Gloamfall development

## Onboarding

1. `npm install`
2. `npm run check` and `npm test` should both pass.
3. Read `AGENTS.md`, then `CLAUDE.md`.

## When to load what

- Changing or adding anything → `steering/invariants.md`.
- Finishing work → `.claude/skills/verify/SKILL.md`.
- Adding monsters, tiles, screens or keys → `.claude/skills/add-content/SKILL.md`.
- New painted art → `.claude/skills/art-sheets/SKILL.md`.
- Roadmap work → `.claude/skills/roadmap-wave/SKILL.md`.
