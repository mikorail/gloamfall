# Gloamfall

A first-person RPG in the spirit of Daggerfall, running in the browser. TypeScript, Three.js and Vite, with no UI framework and no server.

## What is in it

- A large province of regions and towns, seamless wilderness between them, and enterable buildings.
- Seeded 3D dungeons with traps, puzzles, secret walls, floods, libraries, collapsing floors and a daily trial.
- Real-time melee with distinct weapon moves, bows and magic; enemy roles, boss phases, surrender and ransom.
- Skills that grow by use, custom classes, guilds, law and courts, trade, property, companions and pets.
- Weather, seasons, calendars, faiths, wars and news that travel.
- Import of Realmforge world exports (`.json`), including multi-planet universes.

## Run

Needs Node 24 (the scripts load it through nvm if present).

```bash
npm install
```

```bash
npm run dev
```

Then open the address Vite prints. `scripts/dev.sh` does the same on port 5196.

| Command | Does |
|---|---|
| `npm run dev` | development server |
| `npm run build` | production build into `dist/` |
| `scripts/prod.sh` | serve that build on port 5197 |
| `npm run check` | type check |
| `npm test` | tests (Node test runner) |

## Controls

| Key | Action | Key | Action |
|---|---|---|---|
| `WASD` | move | `E` | use, talk |
| `Shift` / `C` | run / sneak | `Space` | jump, climb |
| drag left mouse | thrust, slash, chop | `Q` | block |
| `R` | bow | `F` / right mouse | cast |
| `1` / `2` | heal / mana | `8` / `9` | bomb / snare |
| `I` `J` `M` | pack, journal, map | `K` / `P` | spells / party |
| `V` / `G` / `B` | cook / forage / tame | `.` `,` `;` | ride / boat / claim land |
| `/` | key help | `\` | speed meter |
| `F2` | debug console | | |

Keys can be rebound from the pause menu. Gamepads are supported.

## Layout

```
src/          game source (game.ts is the loop, game/ holds its behaviour, screens/ the panels)
tests/        node tests, sources loaded through Vite
public/       painted art (WebP)
scripts/      dev, production and art-slicing helpers
docs/         design notes and art prompts
```

## Documents

- [docs/DESIGN.md](docs/DESIGN.md): how it is put together and why.
- [ROADMAP.md](ROADMAP.md): what is done and what is open.
- [docs/ART_PROMPTS.md](docs/ART_PROMPTS.md): how the art sheets are made.

## Working with coding agents

- [AGENTS.md](AGENTS.md): start here, for any harness.
- [CLAUDE.md](CLAUDE.md): detailed module map and invariants.
- `.claude/skills/`: step-by-step skills (also linked at `.kiro/skills/`).
- `.kiro/steering/`: product, tech and structure steering.
- `powers/gloamfall-dev/`: the same guidance packaged as a Kiro power.

The game itself makes no AI-model calls.
