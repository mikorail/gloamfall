# Gloamfall Roadmap & Cross-Project Comparison

## Completed Milestones

### Core & Daggerfall-Scale Foundation (MVP + 1–10)
- **MVP**: Walkable town, themed procedural dungeons, real-time melee + magic, classes, levelling, loot tiers, shops/inn, daily contract board, journal, automap + minimap, localStorage save.
- **1. Feel pass**: Procedural SFX + dungeon drone + drips + footsteps + generative town/dungeon music, torch-distance sprite shading, hit squash/death shrink, 3D-projected floating damage numbers, weapon-specific swing art & directional animations, target health bar, volume/music/brightness sliders.
- **2. Interiors + NPCs**: Walkable interiors (inn, smith, apothecary, Fighters Guild, Mages Guild, Thieves Guild, Temple, Bank, Castle Throne Room, townsman cottages, purchasable player residence), varied multi-story building facades, NPC schedules, per-NPC memory, rumours, compass directions.
- **3. Skills & Custom Class Builder**: 30 Daggerfall-style skills (combat, all 6 magic schools, climbing, swimming, jumping, backstabbing, pickpocket, dodging, languages, etiquette, streetwise, medical, mercantile), skill-driven levelling, full Custom Class Builder with Advancement Dagger gauge.
- **4. Massive Overworld & Seamless Wilderness**: 44 named regions across a 120×90 province (~1,280+ locations), zoomable Province → Region map (`O`) with search, fast travel (Foot/Horse/Wagon/Ship), camping, ambush arenas, and **seamless 3D chunk-streamed wilderness** walkable out of city gates.
- **5. Magic, Spellmaker, Enchanting & Alchemy**: Spellbook (`K`) with 15 spells (including Levitate, Water Breathing, Open Lock, Cure Disease, Pacify, Mark/Recall), Mages Guild Spellmaker, Enchanting, and Apothecary Alchemy bench.
- **6. Society, Crime & Courts**: 4 guilds with 6 ranks & reputation, stealth, pickpocketing, house burglary, disguises, bounty/City Watch, Magistrate Court Trials, Province Bank (interest/loans), purchasable houses, horses, wagons, and coastal ships.
- **7. Quest Engine & Main Quest**: Template-based guild/NPC quests + 5-act Main Quest chain (*The Shattered Seal of Gloamfall*) with victory epilogue.
- **8. True 3D Multi-Elevation Dungeons**: 6 themes (crypt, cave, ruin, water, fire, ice), 76×76–92×92 sprawling labyrinths with variable floor elevations, ramps, bridges, towering ceilings, iron levers & portcullises, arcane teleporters, traps, locked doors/chests, secret walls, jumping, wall climbing, swimming, and levitation.
- **9. Full-Fidelity Realmforge World Import**: Imports full `pw × ph` Realmforge `.json` exports (biomes, heightmap, roads, rivers, up to 140 burgs, cultures, religions, states/wars, notable people, artifacts, wonders, monsters/lairs, outlaw camps, chronicle events).
- **10. Polish**: Gamepad/Controller support, FOV/sensitivity/invert-Y/reduced-motion/high-contrast/large-text accessibility, 16×16 spatial chunked `InstancedMesh` frustum culling.

### Wanderer Living-World & Combat Pass (Completed)
- **Directional Combat, Bows, Shields & Limbs**: Mouse-drag Thrust/Slash/Chop swings, Bows & Arrows (`R`), Shield Blocking (`Q`), 11-slot paperdoll gear + encumbrance, 6-part limb damage/severing/bleed, 3D visual scale variation for monsters & NPCs, Body Augments, and 10 Realmforge Genre Skins.
- **Culture, Calendars, Cooking & Weather**: Local cultural 12-month calendars, 4 seasons, interactive Feast Days, Hearth/Campfire Cooking (`V`) & Cookbook, dynamic Weather (`#wx` rain/storm/snow/blizzard/fog/sandstorm/ashfall) with townsfolk sheltering.
- **Living People, Companions & Deep Social Sim**: World notables in towns, 3D Companions (`P`) with orders/banter/healing power, Tamed 3D Pets (`B`), Wanderer Talk Hub (Oath Rituals, inner-voice Skill Checks, Courtship/Marriage), Murim Cultivation, Crown & Anchor Dice, Deep-Time Bestiary/Fossils/Flora (`G`), Disasters/Quarantines, Nemesis/Rivals/Villains, Sailing/Wrecks, and 3-Planet Rifts (`H`).

---

## Completed Expansion Milestones (11–17)
- **11. Aerial Combat & Flying Monsters (Done):** True 3D airborne enemies (*Harpy*, *Sky Wyvern*, *Shadow Drake*, *Astral Wisp*) hovering above the floor, swooping down to attack, with wing-crippling crits that ground them.
- **12. Dark Brotherhood & Conspiracy Orgs (Done):** *The Ashen Hand* (blood oath, assassination contracts, Nightshade poison blade coatings, ranks) and *The Veiled Conclave* (court conspiracies, blackmail dossiers, ranks) with underground sewer sanctuaries.
- **13. 3D Arena, Caravaning & Commodity Tradeways (Done):** Live 3D Gladiator Arena pit in cities (escalating champion bouts, Arena ranks, gold purse), 9-commodity regional & contraband tradeways with dynamic per-settlement pricing and customs risk, plus overland merchant caravan contracts.
- **14. Underground Sewers, Underdark, Ladders & Hatches (Done):** City Sewer Hatches (`T.HATCH`), climbable 3D Ladders (`T.LADDER`), and subterranean sewer/Underdark networks linking secret sanctuaries and smuggler vaults.
- **15. Skyworld, Skyships & Astral Portals (Done):** Floating Sky-Islands (`kind: 'sky'`) above the clouds with cloud-bridges and aerial beasts, purchasable Skyships, and city Astral Sky-Portals (`T.PORTAL`).
- **16. Underwater World, Rivers, Seas & 3D Naval Boarding (Done):** 3D Underwater Reefs, Kelp Forests & Drowned Ruins (`kind: 'underwater'`) with Reef Sharks & Kraken, plus walkable 3D Ship-to-Ship Boarding Decks (`kind: 'ship'`) with gangplank pirate fights, crew hiring, and broadside volleys.
- **17. Interactive Doors, Lockpicking Mini-Game, Treasure Maps, Fishing & 3D Campfires (Done):** Destroyable wooden doors (with HP splintering) vs. indestructible Reinforced Steel Doors (`T.REINFORCED_DOOR`), interactive Pin-Tumbler Lockpicking Mini-Game, Treasure Maps & buried wilderness hoards (`G`), Fishing (`G` on water or ship decks), and physical 3D Campfires (`T.CAMPFIRE`).

## Completed Expansion Milestones (18–24)

### 18. Expanded NPC Professions, Visual Uniforms & Wilderness Travellers (Done)
- Distinct artisan & specialist professions with recognizable visual sprite hints/outfits: **Tailor**, **Tanner**, **Bookseller**, **Shipwright**, **Locksmith**, **Physician**, **Farmer**, **Miner**, **Bard**, and **Stablemaster**.
- Friendly roaming NPCs in the seamless wilderness, jungles, forests, and roads: wandering pilgrims, rangers, travelling merchants, and roadside bards.

### 19. Libraries, Collectible Lore Books & Skill Books (Done)
- Enterable **City Libraries** and **Booksellers** in major settlements (`T.BOOKSHELF`).
- Collectible, readable **Lore Books** generated from world/Realmforge chronicle history, local cultures, religions, and deep-time bestiary entries, stored in a personal Codex (`[N]`).
- Rare **Skill Books** found/bought in libraries that permanently raise specific skills (+5) when read.

### 20. Equippable Relics & Named Legendary Artifacts (Done)
- Converts imported **Realmforge `artifacts`** and bespoke **Named Legendary Weapons & Armor** into mythic-tier (`tier: 7`) equippable items dropped by bosses and relic commissions.
- Unique chronicle lore, trick forms, and passive powers (`soulCapture`, `emberAura`, `undeadBane`, `wardProc`, `bloodRally`, `voidSight`).

### 21. Autonomous NPC Cycle of Life & Deep Simulation (Done)
- Full **NPC Cycle of Life** (`src/cyclesim.ts`): citizens aging over years, courting/marrying, birthing heirs, retiring, passing away, and migrating between towns with a live Chronicle (`[N]`).
- **Transit Depot Timetables** (Steam Trains, Airships, Hover-Metro, Astral Skiffs) and procedural **854-species Bestiary / 360-species Flora** Field Guide.

### 22. True Multi-Genre Systems (All 10 Realmforge Genres) (Done)
- **Genre-Driven 3D Visuals, Textures & Soundscapes**: Custom procedural wall/floor textures, skyboxes/fog, and genre-specific WebAudio music styles across Cyberpunk, Steampunk/Dieselpunk, Wasteland, Solarpunk, Biopunk, Twilight, and Cosmic Eldritch (`src/multigenre.ts`, `src/tex.ts`, `src/render.ts`, `src/audio.ts`).
- **Genre Weapons, Tools & Mini-Games**: Firearms & energy weapons (Flintlock, Steam-Rifle, Smart-Pistol, Plasma Carbine, Railgun, Bio-Acid Spitter, Void-Lance) with magazine reload, bursts, and jam clearing; interactive **Hacking / Circuit Frequency Mini-Game** on tech-genre locked doors.
- **Genre-Native "Magic" Equivalents, Dungeons, Factions, Transit & 7-Planet Rifts**: Genre profiles, 5 genre legacy dungeon archetypes (`[L]`), and 7 cross-genre Rift planets (`src/worldsim.ts`).

### 23. Soulsborne / Bloodborne / Elden Ring World & Combat Layer (Done)
- **World & Level Architecture**: Sites of Grace / Lanterns (`T.GRACE`), One-Way Shortcut Gates (`T.ONEWAY_GATE`), Boss Mist Walls (`T.MIST_WALL`), roaming wilderness **Field Bosses** (Mounted Dusk Knight), Bloodstain corpse-run economy, and Shardbearer **World Phase** shifts (*Normal → Dusk → Blood Moon → Eclipse*).
- **Combat & Build Identity**: Stamina bar, Poise/Stance-Break → 2.2× **Visceral Riposte**, **Quickstep Dodge** (`[X]`) with i-frames, **Timed Parry** (`[U]`), **Crimson Flasks** (`[3]`), **Bloodborne Rally** health regain, mid-combo **Trick Weapons** (`[T]`), 4 Covenants, and Insight.

### 24. Immersive Sim / Thief / Dishonored Stealth Sandbox Layer (Done)
- **Light, Shadow & Sound Simulation**: Real-time **Light Gem** (`0..100%`) in HUD, extinguishable **Torches / Lamps** (`T.TORCH`), surface acoustics (moss/grass/stone/water/deck), and guard awareness states (`Unaware → Suspicious → Investigating → Alerted`).
- **Stealth Toolkit & Powers**: Corner leaning (`[`/`]`), body carrying/hiding, **Special Arrows & Gadgets** (`[Y]` cycle / `[R]` fire: Water, Moss, Rope, Noisemaker, Sleep Dart, Flashbomb), Dishonored/Deus Ex powers (`[Z]`: **Blink**, **Dark Vision**, **Possession**, **Bend Time**), multi-entry building routes (front door, cellar sewer hatch, skylight ladder), and **High/Low Chaos** reactivity.

---

## Completed Expansion Milestones (25–46 — Full Vision Implemented)

### 25. Feel, Lighting, Physical Props & Elemental Chemistry
- **Radial Quick-Wheel (`Alt` / Gamepad Bumper)**: Hold-to-open radial wheel for spells, stealth arrows, Dishonored powers, flasks, trick transform, and leaning.
- **True 3D Dynamic Torch/Grace Lighting**: Pooled nearby 3D `PointLight`s on lit `T.TORCH`, `T.CAMPFIRE`, and `T.GRACE` tiles so dousing a torch visibly plunges hallways into darkness.
- **Physical 3D Bloodstains, Bodies & Bounty Boards**: Render dropped Bloodstains and downed/sleeping bodies as interactive 3D sprites in the world (reclaim Echoes, drag/hide bodies in shadow alcoves) plus clickable town-square Bounty Boards.
- **Elemental Surface Reactions**: Oil spills ignite from fire/torches, water conducts shock/EMP to stun groups, frost freezes water into walkable ice, and smoke/flashbombs break guard line-of-sight.

### 26. Live 3D Faction Sieges & Territory Wars
- Contested Realmforge war fronts stage live **3D sieges** around settlements — instanced armies clashing at breached walls, flaming projectiles/airships overhead, and dynamic settlement ownership shifts.
- Fight on the front line or infiltrate during the chaos to assassinate the besieging commander.

### 27. True Multi-Story Vertical Interiors & Parkour Rooftops
- Upgrade key buildings (Castles, Cathedrals, Banks, Cyberpunk Arcologies) into **2–4 floor vertical interiors** with stairs, elevators, ventilation shafts, balconies, and connected city rooftops for Thief/Dishonored vertical infiltration.

### 28. Stronghold / Base Building & Settlement Founding
- Claim a ruined keep, wilderness clearing, sky-island, or derelict station and construct it tile-by-tile (walls, forge, library, barracks, turrets, docks).
- Assign rescued NPCs and companions to run it, generate income, and defend it against Nemesis raids or Blood Moon sieges.

### 29. Telegraphed Multi-Phase Boss Choreography
- Distinct 3D attack telegraphs for Legacy Dungeon & Field Bosses (windup glows, ground shockwave rings, sweeping breath cones, phase-2 arena mutations, destructible cover pillars) tuned for quickstep i-frames, timed parries, and stance-breaks.

### 30. Procedural Companion & Nemesis Story Arcs
- Multi-stage personal questlines for recruited Companions (loyalty, betrayal, romance, unique ultimate ability).
- Adaptive **Nemesis** encounters that evolve based on how you defeated them last time (e.g., new elemental resistances, prosthetic augments, or ambush squads).

### 31. Combat, Builds & Crafting Expansions
- **Mounted & Vehicle Combat**: Fight from horseback, war-rigs, hover-skiffs, or living striders — lance charges, drive-by bursts, and vehicle armor/weapon upgrades.
- **Modular Weapon & Gadget Forging**: Craft custom weapons from swappable parts (blade/barrel + hilt/frame + core/rune) and build custom Dishonored/Cyberpunk traps (spring-razors, cryo-mines, arc-pylons, gas grenades).
- **Necromancy, Golemancy & Drone Swarms**: Raise skeletal thralls, assemble clockwork automatons, splice bio-minions, or deploy cyberpunk combat drones with squad commands.
- **Dual-Wielding & Stance Mastery**: Equip a second weapon in the offhand (dagger + sword, twin pistols, sword + wand) with unique dual-wield combos and unlockable martial/school stances.

### 32. World, Exploration & Dynamic Environment
- **Seasonal Physical World-State**: Rivers and lakes freeze into walkable ice in winter, monsoon rains flood low ruins and reveal hidden sunken passages, and summer droughts expose dry riverbeds with ancient shipwrecks.
- **Procedural World Wonders & Living Megastructures**: Climbable 3D landmarks imported from Realmforge `wonders` (Great Bridges, Colossi, Orbital Elevators, Hanging Gardens, Sunken Cathedrals).
- **Planar Pocket Realms & Dreamworlds**: Enter Mirror Realms, Shadowfell, Astral Sea, playable 3D neon-wireframe Cyberspace Net-Grids, or Eldritch Dreamlands with altered gravity and surreal rules.
- **Prison Break & Escape Sandboxes**: Getting arrested or captured drops you into a multi-room 3D dungeon-prison (steal keys, dig a sewer tunnel, incite a riot, or bribe a guard).

### 33. Economy, Politics & Roleplay Depth
- **Player-Owned Guilds, Shops & Trade Empires**: Open your own tavern, smithy, apothecary, or megacorp branch; set prices, hire NPC staff, run automated caravan/airship routes, and buy out rival merchants.
- **Town Crier / Broadsheet Newspaper & Living Rumour Web**: Weekly procedural broadsheets printing your deeds (or framing you for crimes), wars, market crashes, and dungeon leads, plus planting propaganda or fake stories.
- **Court Intrigue, Coups & Coronation**: Rise from citizen to Baron, Mayor, or Sovereign of a Realmforge state — pass edicts (tax rates, curfews, magic bans, guard funding), survive assassination plots, or stage a coup.

### 34. Endgame, Content & Replayability
- **World-Ending Cataclysm Crises**: Late-game province-wide crises (Undead Blight, Sky-Armada Invasion, Rogue AI Singularity, Eldritch Breach) that physically corrupt regions and settlements over time until stopped at the source.
- **Endless Deep-Delve / Chalice Abyss**: Infinite descending procedural tower/abyss with escalating modifiers (low-grav, pitch-dark, double-boss, no-flask) and depth tracking.
- **Personal Trophy Hall & Living Museum**: Physically display Legendary Relics, Boss Heads, Rare Fossils, and 854-Species specimens on 3D pedestals and weapon racks in your Stronghold or Residence.
- **Custom Content / Mod JSON Pack Loader**: Drop in a `.json` pack to add custom weapons, monsters, spells, books, or quests alongside Realmforge worlds with zero coding.

### 35. Survival, Expeditions, Cartography & Dynamic World Events
- **Toggleable Hardcore Survival & Expedition Mode**: Hunger, thirst, body temperature (frostbite/heatstroke/ash-lung), lantern oil & battery drain, pack mules, and deployable 3D camp tents.
- **Cartography & Map-Selling**: Mapping unexplored wilderness chunks, deep-time ruins, and dungeon floors generates sellable **Survey Charts** for guilds, shipwrights, and cartographers.
- **Travelling Bazaars & Timed World Events**: Roaming 3-day events — **Sky-Bazaar Airships**, **Meteor / Drop-Pod Crash Sites** (race Rivals to loot), **Public Executions** (stealth rescue), and **Seasonal Festival Tournaments** (archery, jousting, hacking races).
- **Pet & Mount Breeding / Gene-Splicing**: Breed tamed beasts, horses, or biopunk striders at your Stronghold/Stables to pass down speed, scale, color, and elemental traits.

### 36. Trigger-Runes, New Game+, Ghost-Seed Sharing & UX
- **Trigger-Rune / Cyber-Macro Combos**: Socket cause-and-effect triggers into gear (e.g., *On Perfect Parry → Shock Nova*, *On Backstab → Reset Blink*, *On Low HP → Auto-Smoke Bomb*).
- **New Game+ (NG+) & Challenge Runs**: Carry Codex, Legendary Relics, and skills into a higher-tier remixed world seed with extra bosses/invaders and optional Ironman / No-Flask / Pacifist-Ghost modifiers.
- **Asynchronous Bloodstain & Ghost-Seed Sharing**: Export/import tiny JSON echoes so friends' death bloodstains, cryptic floor messages, and boss monuments appear in your 3D world.
- **Custom Keybind Remapping & Deed/Achievement Wall**: Rebind any keyboard/gamepad control in settings, plus an in-game Deed tracker unlocking titles and starting perks.

### 37. Skill Trees, Prestige Ascensions & Build Mastery
- **Visual Branching Skill Trees & Keystones**: Interactive node-graph perk trees across **6 Master Constellations** (*Vanguard*, *Shadow*, *Arcane/Netrunner*, *Marksman*, *Artisan*, *Sovereign*) with game-changing Keystone Capstones (*Blink-Assassinate*, *Parry-Refills-Flask*, *Dual-Cast Overcharge*, *Zero-Noise Sprint*, *Ricochet Rail-Shot*).
- **Prestige Classes & Subclass Ascensions (Lvl 10+)**: Unlockable hybrid ascendancies tied to guilds, quests, or genres (*Spellblade*, *Blood-Hunter*, *Shadowdancer*, *Netrunner-Ghost*, *Clockwork Artificer*, *Necro-Lord*, *Void-Walker*, *Murim Sword-Saint*).
- **Weapon Arts / Ashes of War & Spell Evolution**: Repeated use levels weapon/spell Mastery Ranks (★1–★5), unlocking active **Weapon Arts** (Spinning Cleave, Shield-Slam Shockwave, Overcharged Rail-Beam) and evolved spell variants.
- **Body/Mind Modification Tree**: Dedicated Cyberware / Bio-Mutation / Eldritch Graft tree paired with a **Humanity / Cyberpsychosis / Frenzy** risk-reward threshold.
- **Faction & Covenant Exclusive Perk Branches**: Secret mini-trees unlocked by ranking up in guilds, megacorps, or Soulsborne Covenants.
- **Build Loadouts, Stat Breakpoints, Respec Shrines & Codex Perks**: Passive 10-point attribute breakpoints, **Respec Shrines**, one-click **Build Loadouts**, and permanent lore/bestiary mastery bonuses from your Codex & 854-species Field Guide.

### 38. Planetary Layers, Multi-Continent & Solar System Scale
- **Multi-Continent & Ocean-Crossing World Scale**: Multiple distinct continents, archipelagos, polar icecaps, and open oceans navigable seamlessly by ship or airship.
- **Full Solar System & Interplanetary Star-Map (30+ Worlds)**: Procedural star system of planets, moons, asteroid belts, and orbital stations piloted between via Skyship/Starship.
- **Continental 3D Underdark Layer**: Mirrored subterranean continent beneath the overworld (fungal forests, magma seas, subterranean oceans, deep-dweller cities linked by sinkholes and mine shafts).
- **Full Stratosphere & Sky-Continent Layer**: Complete upper-world layer with floating archipelagos, jet-streams, sky-whales, orbital rings, and sky-pirate armadas.
- **Abyssal Deep-Sea Continent**: Subnautica-scale ocean floor with sunken empires, hydrothermal vents, trench leviathans, diving bells/submersibles, and domed seabed cities.

### 39. Grand Simulation: Economy, Warfare, Fleets & Infrastructure
- **Simulated 10,000-Node Supply Chain Economy**: Mines, farms, mills, refineries, and ports physically produce goods hauled by visible 3D caravans, trains, ships, and airships; raiding convoys causes real shortages and price spikes.
- **Grand Field Warfare & Live Moving Frontlines**: Armies march across the overworld, build siege camps, clash in massive 3D pitched field battles (cavalry, artillery, mages, mechs), and redraw borders in real time.
- **100-Year City Growth, Collapse & Ruin Evolution**: Prosperous villages grow into walled capitals over decades; besieged/plagued cities crumble into overgrown 3D ruins inhabited by monsters.
- **Grand Naval & Skyship Fleet Command**: Build and command fleets of galleons, ironclads, sky-dreadnoughts, or star-frigates for port blockades, trade patrols, and multi-ship 3D broadside & boarding battles.
- **Continental Infrastructure Builder**: Fund and physically construct province-wide railroads, highways, aqueducts, sky-beacons, and leyline portal networks.

### 40. Colossal Encounters, Mega-Dungeons & Autonomous World Actors
- **Colossal Roaming Titans & Climbable Megabeasts**: Skyscraper-sized wandering Titans, Leviathans, and War-Walkers roaming the wilderness and seas that you grapple/Blink onto and climb to strike weakpoints.
- **100-Floor Continental Mega-Dungeons & World-Trees**: Towering 100-floor vertical labyrinths with internal towns, biome strata, faction turf wars, and rival delver camps.
- **Autonomous Rival Adventuring Parties & Guilds**: Dozens of AI hero, mercenary, and netrunner squads roaming the province — clearing dungeons, claiming bounties, trading, or ambushing you at dungeon exits.
- **Dynamic Apex Food Chains & Wildlife Migration**: Seasonal herd migrations, predator-prey ecology, pest swarms from over-hunting, and territory shifts when apex monsters fall.
- **Civilization-Scale Megaprojects**: Construct world-altering wonders (Solar Spire, Weather-Control Tower, Planar Bridge, Orbital Cannon, Arcane Citadel) requiring multi-region resources and triggering rival interventions.

### 41. Shadow-Wars, Living Faiths, Lost Eras & Procedural Sagas
- **Global Espionage & Shadow-War Network**: Plant spies in foreign courts, intercept couriers/data-packets, fund rebel cells, rig elections, and trigger proxy wars.
- **Living Religions, Schisms, Crusades & Custom Faiths**: Religious heresies, crusades/inquisitions, manifested Avatars, and founding your own custom religion/cult with custom tenets.
- **Decipherable Lost Languages & Ancient Civilizations**: Untranslated ruin glyphs gradually deciphered via Rosetta tablets and Codex books to unlock murals, forbidden spells, and hidden vaults.
- **Time-Rifts & Playable Historical Eras**: Step through Chronos Rifts to visit the same world 1,000 years in the past (gleaming ancient capitals, extinct megafauna) and alter history to reshape the present.
- **Procedural Campaign Director (Endless Interwoven World-Sagas)**: Zero-LLM systemic narrative director chaining your Nemesis, Guild Wars, Cataclysm Crises, Blood Moons, and Royal Coups into unique multi-act sagas per world seed.

### 42. Playable Origins, Body-Swapping, Destructible Terrain & Forensics
- **Playable Non-Human & Monster Origins**: Start as a Vampire Lord, Android/Synth, Undead Lich, Dragonkin, Bio-Symbiote, or Clockwork Automaton with unique movement, upkeep, and city reactions.
- **Destructible Tile Engineering & Tunneling**: Blast breaches through dungeon/castle walls with explosives, siege magic, or railguns; tunnel under vaults; collapse bridges; or breach dams to flood tunnels.
- **Procedural Detective & Forensics Sandbox**: Unfolding murder mysteries and corporate heists in 1,000-citizen capitals — examine crime scenes, check alibi schedules, interrogate suspects, and link clues on a **Corkboard Evidence Board**.
- **Soul-Hopping & Permanent Body-Swapping**: Cast *Mind-Transfer* or *Neural Jack* to jump into any NPC or monster's body (sign royal edicts as a king, fly as a dragon, infiltrate vaults as a guard captain).
- **Resolve, Virtues & Psychological States**: Track *Resolve, Dread, Obsession, Empathy* during brutal delves — triggering **Virtues** (*Stalwart, Focused*) or **Afflictions** (*Paranoid, Bloodthirsty*) that reshape combat and inner-voice dialogue.

### 43. Leagues, Stronghold Logic, Resonance, Cryptids & 3D God-Mode
- **Province-Wide Racing, Sports & Monster-Tamer Leagues**: Seasonal Chariot/Hover-Skiff/Skyship racing, Tamed-Beast battle leagues, Sniper Trials, and Underground Fight Clubs with brackets, sponsors, and betting.
- **Stronghold Logic Wiring & Automated Defense Factories**: Wire pressure plates, levers, turrets, traps, and resource extractors inside your Stronghold into automated defense mazes and refineries.
- **Acoustic / Tonal Puzzles & Resonance Magic**: Procedural WebAudio tones/chords that shatter crystal walls, open harmonic temple doors, jam security drones, or calm titans.
- **Procedural Folklore, Cryptids & Midnight Urban Legends**: World-seed ghost stories and tavern myths — some hoaxes, others real hidden encounters manifesting only under specific moons, weather, or ruins.
- **Live 3D God-Mode / Demiurge Sandbox**: Toggle spectator/god mode to drop meteors, spawn armies, bless a villager into a Chosen One, or trigger a Blood Moon and watch your 3D world react live.

### 44. Seamless Horizons, Celestial Skybox, Diegetic Hands, Dungeon Plots & Voice-Synth
- **Zero-Loading Seamless City Horizons**: Render settlements directly inside the streaming 3D overworld so you spot city walls, castle spires, and neon megatowers rising on the horizon from afar and walk straight through the gates with no transition.
- **Procedural 3D Celestial Skybox**: Animated starfields, twin moons, ringed gas giants on Rift planets, shimmering Auroras in frost regions, drifting cloud decks, and visible storm fronts rolling across the sky.
- **Diegetic Left/Right First-Person Hands**: Show both hands in first-person — sword + shield, lantern + dagger, dual pistols, spell-casting runes, or a glowing Cyberdeck — with physical lantern sway and a held brass compass.
- **Procedural Dungeon Mini-Plots**: Every dungeon rolls a self-contained environmental story (*Doomed Expedition*, *Vault Mutiny*, *Cursed Banquet*, *Rogue AI Lockdown*) with matching journals, barricades, trapped survivors to rescue, and boss taunts.
- **Procedural WebAudio Voice-Synth**: Zero-asset synthesized speech cadences pitched by species, age, and genre (vocoder static for Cyberpunk, echoing chimes for Cosmic, gruff bass for Dwarves/Orcs) whenever NPCs speak.
- **Heraldry & Gear Dye Studio**: A 16×16 crest painter and dye bench to customize your shield emblem, guild banners, stronghold flags, and cloak colors.

### 45. Smashable Physics, Social Stealth, Spell-Weaving & Free-Sailing
- **Smashable 3D Props & Particle Debris**: Shatter barrels, crates, pottery, tables, and glass windows into 3D splinters revealing hidden loot, coins, or secret floor switches.
- **Hitman-Style Social Stealth & Blending**: Knock out guards, chefs, nobles, or corp-techs, steal their uniform, and blend at interactive stations (guard posts, tavern bars, terminals) to slip past Enforcers.
- **Elemental Spell-Weaving & Custom Combo Chains**: Fuse two elements on the fly (*Fire + Water → Steam Cloud*, *Frost + Shock → Shatter*, *Arcane + Gravity → Singularity*) and customize 3-hit directional melee combo chains.
- **Live 3D Free-Sailing & Uncharted Islands**: Steer your 3D ship directly across open seas with wind direction, spot uncharted islands on the horizon, drop anchor to dive reefs, and fight Kraken tentacles boarding the deck.

### 46. Archaeology, Market Ticker, Squad Formations & Hall of Legends
- **Archaeology & Ancient Blueprint Reconstruction**: Excavate fragmented fossils, titan bones, and pre-war schematics across biomes and reassemble them to unlock lost blueprints (Aether Glider, Ancient Mech, Sun-Blade).
- **Dynamic Guild Stock Exchange & Smuggling Rings**: Live regional market ticker across 1,000+ burgs — invest in trade leagues, profit from war/famine shortages, or run contraband past harbor customs patrols.
- **Squad Formations & Campfire Party Morale**: Command companions in tactical formations (*Shield-Wall*, *Flank Ambush*, *Guard Caster*) and watch them bond or clash around 3D campfires based on their Realmforge cultures and faiths.
- **Hall of Legends Timeline**: Illustrated chronicle of your entire run tracking every slain Shardbearer, discovered relic, conquered city, marriage, and world shift from Day 1 onward.

## Completed: World Variety, Import Fidelity & Talk
- Full `wanderer-universe` import (all planets, rifts, underground/sky/sea layers), varied towns and wilderness, biome places, procedural flora/fauna/folk/monster variety, wounded art, road life, skies and soundscapes.
- Bounded texture/material caches, art preload, collapsible key help.
- **47. Talk & Animals**: culture voice packs and faith lore from the export, follow-up topics ("Who are you", "What news"), attitude-aware greetings, street barks and overheard gossip, animal observe/feed/soothe/tame, animal speech at Wild Tongue 20.

---

## Planned (Not Started)
Some items extend systems listed as done in milestones 25–46; check what exists before building.

### 48. Use Remaining Export Data
- [x] Shop lines per culture; service lines no longer tied to one genre (guild screens still use fixed names)
- [x] Personal speech tics and temper for notables
- [x] Phrasebook: learn local words for better prices and trust
- [x] Local dishes at inns, tavern games with their own rules
- [x] Trade goods: buy low, sell high between towns
- [x] Law per culture: fine, lash, exile
- [x] Taboos that cost reputation when broken
- [x] Holy days, liturgy and scripture in temples
- [x] Rites seen in the street: births, weddings, funerals
- [x] Library books from culture literature
- [x] State relations: border checks, hostile greetings, passes

### 49. Living World
- [x] NPC daily routines: home, work, tavern, bed
- [x] Wars with front lines, refugees, sieges, towns changing hands
- [x] Prices shift with war, disaster and blocked roads
- [x] News travels: far events arrive late, sometimes wrong
- [x] Companions comment on places, argue, have own quests
- [x] Reputation spreads so strangers know your deeds
- [x] Caravans to join, guard or rob
- [x] Seasons change ground, trees, rivers and festivals

### 50. Quests From the World
- [x] Jobs offered out of conversation topics
- [x] Relics lost in real chronicle events
- [x] Contract boards per town
- [x] Legendary beast hunts: tracks, lair, trophy
- [x] Investigations: question witnesses, accuse
- [x] Delivery, escort and smuggling chains across towns

### 51. Animals
- [x] Herds with young, predators hunting, nests
- [x] Mounts from large tamed creatures, including flyers
- [x] Pet orders, levels and feeding
- [x] Bestiary screen with pictures
- [x] Animals warn of raids and quakes

### 52. Places & Dungeons
- [x] Room-prefab dungeons per culture, puzzles, mini-bosses
- [x] Enterable giants: hollow tree, colossus interior
- [x] Steerable boats on rivers and sea
- [x] Buy land and build an outpost
- [x] Ruins that match the fallen burg's history

### 53. Combat & RPG
- [x] Enemies flee, flank and call for help
- [x] Limb-targeted hits with visible damage
- [x] Crafting from harvest and beast parts
- [x] Skill perks at 25 / 50 / 75

### 54. Quality of Life
- [x] Quest compass and map pins
- [x] Searchable talk journal
- [x] Key rebinding, minimap zoom
- [x] Multiple save slots, export save to file
- [x] Refresh voices from the world file without a new game

### 55. Optimization & Code Health
- [x] Split `game.ts` (combat, travel, interaction, spawning), then `screens.ts`
- [x] Load large screens on demand
- [ ] World import and wilderness chunk generation in a Web Worker — import runs in a worker; chunk generation measured at ~8 ms average, 15 ms worst, so left on the main thread
- [ ] Sprite atlas and instancing for NPCs and monsters — not done; sprites are now a larger share of the remaining draws
- [ ] Pool sprites and materials — not done: creating and removing a sprite measured ~3 µs
- [x] FPS / draw-call overlay (`\\` key)
- [x] Tune the worst spot — surface texture atlas (`atlas.ts`): largest city from ~585 to ~232 average draw calls (peak 677 to 291)
- [x] Graphics presets: view distance, crowd size, clouds
- [x] Automated tests for importer and saves
- [x] Check bundle size, convert PNG assets to WebP

**Suggested first:** shop lines and speech tics (48), jobs from conversation (50), daily routines (49), Web Worker generation (55).

---

## Ideas Backlog: Waves 9+ (Not Started)
Some items may extend systems listed as done earlier; check what exists before building.

### 56. Stability & Proof
- [ ] Hand-play 1–2 hours (nothing in waves 1–8 has been played by a person)
- [x] `git init`, first commit
- [x] Palisade blocks movement (walk-through now)
- [x] Guild screens use local names
- [x] Key help shows rebound keys
- [x] Crafting button in inventory
- [ ] Balance pass: pay, prices, tolls, sentences, hunger, combat (combat growth and gaol done; economy needs hand-play numbers)
- [x] Investigate the single 374 ms area-build spike
- [x] First-hour tutorial quests: boat, taming, notice board
- [ ] Hide or merge old overlapping systems (two trade screens, hub clutter) (trade merged, hub tabs renamed; hub contents and the ` quick wheel still crowded)

### 57. Remaining Export Data
- [x] Local words on door signs and local numerals on shop price tags
- [x] Heresies become secret cults (priest’s two-part story at the temple)
- [x] Sins and observances drive faith reputation (`faith.ts`; sins matched by wording to theft, felling, drink, holy-day work, false accusation, violence)
- [x] Culture crafts give recipes and shop specialties (`craftwork.ts`)
- [x] Building materials shape town textures (`archWalls`/`archRoofs` in tex.ts)
- [x] Class dress: rich and poor look different (`rankOf` in folk.ts)
- [x] Instruments and scale: town music per culture (song forms not used)
- [x] Smog and fallout forces: weather and health risk
- [x] Leagues and charters give trade perks (`townPerks`, `leagueCargo`)
- [x] Wonder effects as real local bonuses (`boons.ts`)

### 58. Story & Quests
- [x] Quest chains with choices and consequences (`stories.ts`: 3 town stories)
- [x] Main quest generated from the world's history (chapters retold from the chronicle; same five dungeons and shape)
- [x] Faction questlines per realm
- [x] Rival adventurer racing for relics
- [x] A villain who grows if ignored
- [x] Companion romance, betrayal, departure
- [x] Murder mystery with alibis (witnesses clear suspects; places are invented, not yet taken from NPC routines)
- [x] Treasure hunts from scripture and poem riddles
- [x] Heists: plan, guards, escape
- [x] Ending screen: chronicle of your life

### 59. Living World II
- [x] Post-holders (smith, inn, guild…) age, marry, die and pass the work to an heir, worked from the day (`folklife.ts`); you can court and wed a villager (no named-NPC deaths for imported persons, no player heirs)
- [x] Enlist in a realm's army (ranks, pay) and man the walls of a besieged town of that realm (`folklife.ts`, town hall; no field battles)
- [x] Plague spreading outward from one big town, nearer towns first (`hardship.ts`; the sick town is shown in news, prices, and can infect you on entry; not truly along roads)
- [x] Famine from failed harvests (`hardship.ts`, prices up, news near you)
- [x] Pay relief at the notice board to end famine, plague, or lately-conquered ruin (`giveAid`, renown)
- [x] Realm terms of four years end in vote, coup or succession; back a candidate; coups unsettle prices and news (`folklife.ts`)
- [x] Gossip: neighbours name a made-up named source for your deeds (`gazette.ts`)
- [x] Criers on arrival and a broadsheet on the notice board (`gazette.ts`)
- [x] Feast-day contests (wrestling, archery, riddles) at the town hall; no 3D decorations
- [x] Night market: thieves' contact after dark, cheap goods, fence (`blackmarket.ts`)

### 60. Player Progression
- [x] Own up to three businesses that earn by the day, hurt by famine, plague and siege (`estate.ts`)
- [x] Titles Esquire to Duke by standing and gold; rent, tax every 30 days, lapse after three (`estate.ts`; land is rent only, no map holdings)
- [x] Found a village at an outpost; settlers arrive every 4 days and pay a levy (`outposts.ts`)
- [x] Hire guards and workers for your holdings (wages, takings, siege resilience)
- [x] Trophy wall: great beasts slain are listed at home
- [x] Furnish your house: bed, hearth, shelves, strongbox
- [x] Each mastery mark asks for a choice: keen or steady (journal)
- [x] Remains of a boss forge a legendary weapon or armour at home
- [x] Scars (small damage resistance), years (attributes shift), plague caught in sick towns
- [x] New Game+ keeps the world and moves it five years on

### 61. Dungeons II
- [x] More puzzles: rune order, light crystals (turning one turns the next), two weight plates (levers already open gates; true light beams not made)
- [x] Prefabs: flooded, collapsing, library maze
- [x] Visible traps you can lure foes into (also your own snares)
- [x] Factions fighting inside (the dead against the living, armed folk against beasts)
- [x] Prisoners to rescue
- [x] Dungeons change after clearing (squatters move in after 7 days)
- [x] Vertical shafts and rope descents (down two floors)
- [x] Daily challenge dungeon from a seed (notice board)

### 62. Combat II
- [x] Clearly distinct weapon movesets (`battle.ts` `moveOf`; same swing art)
- [x] Enemy roles: shield, archer, healer, brute
- [x] Boss phases and arenas (help and floor hazards at two thirds, frenzy at one third; no purpose-built rooms)
- [x] Elemental reactions everywhere (burn, chill, wet shock on foes; not on townsfolk or scenery)
- [x] Mounted combat (reach and charge damage)
- [x] Thrown items, traps, bombs (bombs and snares, keys 8 and 9; no thrown weapons)
- [x] Non-lethal: surrender and ransom

### 63. Exploration II
- [x] Draw your own maps and sell surveys
- [x] Climbable mountains with summit views
- [x] Cave systems linking dungeons
- [x] Sailing ships between coasts and islands
- [x] Boardable, walkable airship
- [ ] Rare sky events: aurora, blood moon, sandwall
- [x] Photo mode
- [x] Landmark collection log

### 64. Animals II
- [x] Breeding with inherited traits
- [x] Fish species per water
- [x] Farming and livestock
- [x] Seasonal animal migrations
- [x] Legendary beasts that raid towns

### 65. Feel & Presentation
- [x] Animated sprites: walk, attack, die (moved in code: rocking gait, lunge, topple; no drawn frames)
- [x] Directional sprites: front, side, back (approximated in code: face painted over for back, narrowed for side; real art sheets would be better)
- [x] Shadows (blob)
- [x] Footsteps by surface, indoor echo
- [x] 3D weapon and hand models
- [x] Water movement and reflections (done earlier, `water.ts`)
- [x] Particles: smoke, leaves, sparks (and embers)
- [x] Dialogue portraits (cut from each speaker's own drawing)

### 66. Quality of Life II
- [x] Rotating autosaves
- [x] Quest log filters
- [x] Item compare, sort, favourites
- [x] Sell junk in one click
- [x] Gamepad cross: ride, boat, claim land, forage; B/Start close panels (untested on a real pad)
- [ ] Colour-blind and subtitle options
- [ ] Indonesian UI language

### 67. Optimization & Code Health II
- [ ] NPC and monster sprite atlas with instancing
- [ ] Cut wilderness draw calls
- [ ] Split the bundle for a smaller first load
- [ ] Time-slice area building to avoid freezes
- [ ] Compress saves
- [x] Automated in-browser smoke test
- [ ] Split `screens/services.ts` and `types.ts`
- [x] Audit old milestone systems for unused or half-working parts
- [ ] Desktop build (Tauri)

### 68. Magic
- [x] Spellmaker: mix effect, range and cost
- [x] Enchant gear with soul stones
- [x] Wild magic zones and misfires
- [ ] Summons that stay and level up
- [x] Forbidden magic: law and faith react

### 69. Faith
- [x] Divine favour, miracles and curses
- [x] Pilgrimage routes
- [x] Become a priest or found a sect

### 70. Curses & Transformations
- [x] Werebeast, vampire and lich paths, each with a cure quest

### 71. Space
- [x] Walkable ship interior with crew
- [x] Asteroid mining and derelict boarding
- [x] Cross-planet trade and smuggling
- [x] Low gravity and no-air gear

### 72. Survival
- [x] Weather exposure: warm clothes and shelter
- [x] Water supply in deserts
- [x] Injuries that need a healer

### 73. Social
- [x] Letters and couriers: replies arrive days later
- [x] Disguises and false identity
- [x] Tavern rumours that may be lies
- [x] Debts, loans, and bounty hunters after you

### 74. World Texture
- [ ] Interiors showing the owner's job and wealth
- [x] Readable gravestones from world history
- [x] Museum: donate relics
- [x] Fire spreading in towns and forests

### 75. Replay
- [x] Starting backgrounds: prisoner, merchant, shipwreck
- [x] Permadeath mode where an heir continues
- [x] Seeded challenge runs with a local score table
- [x] Import a second world and travel between them

### 76. Tools & Modding
- [x] In-game world editor
- [x] Mod folder: JSON items, monsters and quests
- [x] Debug console: teleport and spawn for faster testing

### 77. Reach
- [ ] Touch controls
- [ ] Installable offline PWA

### 78. Painted Art II
- [x] Townsfolk as paintings: ~16 per species with liveries (humans spr_folk_01–16, elves 17–24, dwarves 25–32, orcs 33–40, goblins 41–48, halflings 49–56, ratfolk 57–64, lizardfolk+saurian 65–72, merfolk 73–80)
- [x] Paper-doll townsfolk (`doll.ts`): 32 heads (`spr_head`), 16 bodies, 16 legs, 16 held items, body and legs each in their own tone; covers the 8 unpainted peoples plus half of painted ones, >100k looks per people and trade
- [x] Paint missing creatures: boar, bear, rat, slime, mimic, shark, kraken, treant (spr_beast_17–32, via Antigravity)
- [x] One large unique boss painting per dungeon theme (spr_boss_01–11, plus 12–16 for named bosses)
- [x] Wounded art cut from the painting (torn cloth, cracked armour)
- [x] Painted props: barrels, stalls, carts, signs, shrines (spr_prop_01–16; crates and stalls swapped, street dressing by house walls, wells)
- [x] 128px art option for close-ups (bosses, dialogue portraits) (bosses done; portraits open)

### 79. Procedural Variety
- [x] Paste-on parts over painted bodies: hats, weapons, shields, capes
- [x] Faction liveries: bandit gangs, guards, cults share colours
- [x] Culture palette tints townsfolk and buildings
- [x] Age and size: children, elders, giants of one species
- [x] Per-dungeon theme tint on foes (crypt pale, fire scorched)

### 80. World Look
- [x] Weather overhaul: PS2-style thick fog, mist, 3D rain/acid/blood rain, hail, snow/blizzard, dust/sandstorm, scorching heat shimmer, ashfall, firestorm embers, spores, starfall, smog; real lightning bolts with distance-delayed thunder (`weather.ts`, `weatherfx.ts`)
- [x] Water with depth: sunken beds and banks, see-through shallows, flowing current pattern, shore foam, caustics, sky reflection (`water.ts`)
- [x] Real-world, fabled and water animals: pets and livestock in towns, biome wildlife, fish shoals, eels, prawns, crabs, turtles, jellyfish, dolphins, sharks, whales, griffins, unicorns, phoenixes, krakens… (`bestiary.ts`, `fauna.ts`)
- [x] Volumetric raymarched clouds and screen-space god rays (`sky.ts` `clouds`, `godrays.ts`)
- [x] Painted skyboxes per biome and planet (`sky.ts` `paintSky`: all 8 paintings `sky_01–08` installed, day ones crossfaded by cloud cover, dusk and night by the clock, aurora in frost, nebula on strange worlds, ash skies over ash; sun and moons still drawn on top)
- [x] Moving water (`water.ts`): one animated surface per area, rivers carry a current along their channel and downhill (world heights), lakes drift, foam at banks and in fast water; current carries swimmers and boats
- [x] Painted tree and plant billboards replace polygon trees (`flora.ts`: each world's species picks a painted trunk + crown by habit, crowns and plants tinted with its leaf colour, crossed quads on alpha-tested atlas pages; fruit still drawn until picked)
- [x] Painted stones: `spr_rock_01–16` by stone form (round, heap, stack, shard, arch), veined stones can be geodes, tinted with the stone colour taken halfway to grey
- [x] Decal set (cracks, moss, blood, scorch) over walls and floors (drawn; painted decals later)
- [x] Building variety: door, window and sign variants (3 doors; windows and signs come from the facade paintings)
- [x] Fix the blue striped dungeon floor

### 81. Art Tools
- [x] In-game art gallery: every sprite and livery, mark bad ones
- [x] Script to slice a 4x4 Gemini sheet into numbered WebP files
- [x] Key-out check that flags leftover magenta or pink
- [x] Prompt doc v2: townsfolk, props, bosses, decals, 4x4 batch sheets

### 82. Checks
- [ ] Gamepad pass for the new keys
- [x] Save size check after S.slain and carried creatures (autosave 76–137 KB, 18 ms; world stored once, ~10 MB imported; slot saves ~10 MB)
- [x] Production build test (`scripts/prod.sh`, port 5197)

### 83. Audit Findings
- [x] Skill-tree perks, prestige classes, trigger runes and New Game+ now do something (`boost` in `skilltree.ts`); several perks were reworded to what the game can do
- [x] Perk points: +1 per level, +1 per first boss of a name
- [x] Unused code removed (nemesis adaptation, companion arcs, spell-weaving, siege state, old whole-monster drawing)
- [x] Shops could be bought from and sold back to at a profit by a good haggler
- [x] Companion arcs and a returning nemesis, if wanted, belong with story (58)
- [ ] Weapon arts: saved in progression, no way to use them

**Suggested order:** (1) stability: hand-play, git, balance, audit (56, 67) · (2) animated and directional sprites, time-sliced building · (3) remaining export data (57) · (4) choice quests, generated main quest, rival (58) · (5) businesses, founding a village, joining armies (59, 60).

---

### 84. Megastructures & Open Doors (Wave 17)
- [x] Every building enterable (every house has a door and a family name; scraps cut by roads are cleared)
- [x] Every person named: townsfolk, crowds, guards, road travellers, wild folk, thinking foes; each with a temper
- [x] Question anyone (who, seen, want, fear, watch news); guarded ones need charm or coin
- [x] Parley with thinking foes: threaten, persuade, bribe, surrender (beasts are not spoken to)
- [x] Great Castle, Great Cavern, Long Bridge, Elder Forest (`mega.ts`, signpost in every town)
- [x] Great City: four linked wards
- [x] Border Wall, God’s Skeleton, Chained Isles, Buried Engine, Pyramid Necropolis
- [ ] Depth for the great works: own quests, law per ward, siege battle, heights and ramps
- [ ] Limit: a tile holds one height, so bridges are raised roads with nothing passing beneath

### 85. Living Skies
- [x] 18 palettes crossed with 33 shows (594 skies): aurora, nebula, meteors, ringed planet, birds, sky whales, vortex, black hole, comet, rainbow, cirrus, lanterns, floating islands, second sun, lightning, river of light, airships, constellations
- [x] All animated: clouds run with the wind, painted skies churn
- [x] One sky per patch of country per day, weighted by genre and climate; `sky` / `sky N` / `sky off` on F2

### 86. Ventures (Wave 18)
- [x] One panel (`'` key) for the sections ticked above; rules in `src/ventures/`, hooks in `game/ventures.ts`
- [ ] Still open: rare sandwall event, interiors showing the owner's wealth, summons that stay and level up
- [ ] Shallow: sailing and airship are visited places rather than piloted craft; heist guards do not patrol; treasure verses are built from place facts, not scripture text
- [ ] Not hand-played or balanced

## Cross-Project Comparison: Realmforge vs. Wanderer vs. Gloamfall

| System / Feature | Realmforge (World Sim) | Realmforge Wanderer (2D ASCII/WASM) | Gloamfall (3D First-Person) | Status in Gloamfall |
| --- | --- | --- | --- | --- |
| **World & Map Scale** | Voronoi continents, multi-planet cosmos, 100s of burgs, layers (surface/underground/sky/sea) | 80×40+ parasangs, 3×3 zones/parasang, multi-planet rifts, true-scale km | 120×90 province (44 regions, ~1,280+ sites), seamless 3D streaming wilderness, 3-planet rifts, full Realmforge JSON import | **Done** (Sky/Underdark/Sea layers in #14–#16) |
| **Cities & Architecture** | Burgs with districts, sectors, wonders, walls, ports | Multi-zone 3×3 / 5×5 sprawling cities, landmarks, outer wards | 96×88 walled multi-story 3D cities, Castles, Guilds, Bank, Temple, 40+ buildings | **Done** (Sewers/Arena/Sky-docks in #13–#15) |
| **Dungeons, Doors & Locks** | Monster lairs, wonders, bandit camps | Multi-level z-strata, towers, pin lockpicking mini-game, traps, secret chambers | 76×76–92×92 3D multi-elevation labyrinths, ramps, bridges, levers/portcullises, teleporters, climb/swim/levitate | **Partial** (Ladders/hatches #14, Destroyable doors & Lockpick mini-game #17) |
| **Combat & Limbs** | Macro armies & wars | Turn-based d20, PV/AV penetration, limb dismemberment, stances, 21 weapon families | Real-time 3D directional mouse-drag swings, bows, shields, 11-slot paperdoll, 6-limb severing/bleed, entity 3D scale | **Done** (Flying monsters in #11) |
| **Magic & Crafting** | Genre forces, artifacts | Arcane research, pacts, rituals, alchemy, crafting, beastcraft, cooking | 15 base spells (6 schools), Daggerfall Spellmaker, Enchanting, Alchemy, Hearth Cooking + Cookbook | **Done** (Poison coatings in #12) |
| **People & Companions** | Sim notables, dynasties, rulers, heroes | Full `lives`/`lifesim`, companions + banter + personal quests + powers, family/marriage/heirs | World notables in towns, 3D Companions + orders/banter/healing, Tamed 3D Pets, Courtship/Marriage | **Partial** (Autonomous life-sim in #18) |
| **Conversation & Checks** | Chronicle events | Talk hub, Water Ritual, Disco/Fallout skill checks + inner voices, gossip, secrets | Wanderer Talk Hub: Oath Ritual, Etiquette/Streetwise/Mercantile checks + inner voice, gossip, secrets, courtship | **Done** |
| **Culture, Calendar & Weather** | 12-month culture calendars, feasts, food, dress, religions, social orders | Local calendars, feasts, seasonal herbs, dynamic weather/storms/shelter, disasters/outbreaks/quarantines | Local cultural calendars, 4 seasons, interactive Feasts, dynamic weather particles + shelter, disasters & quarantines | **Done** |
| **Underworld, Crime & Orgs** | Bandit coves, persecutions, reforms | Crime/bounties, stealth/disguise, Thieves/heists, smugglers, arena | Thieves Guild, pickpocket, house burglary, disguise, smuggler pass, Court Trials, Bounty/Jail | **Partial** (Dark Brotherhood, Conspiracy, Arena in #12–#13) |
| **Trade, Caravans & Naval** | Trade routes, rail, air, sea lanes | Tradeways (25 goods), caravans, rail/air tickets, full sailing + wind + boarding + sea floor + fishing | Horse/Wagon/Ship fast travel, basic broadside + wreck salvage | **Partial** (Tradeways & Caravans #13, Skyships #15, Underwater/Full Sailing #16, Fishing #17) |
| **Wilderness & Exploration** | Species, biomes, landforms | 854-species bestiary, 360-species flora, fossils, lost worlds, buried hoards/treasure maps, campfires | Deep-time megafauna/dinosaurs, fossils, flora foraging/felling, augments, 10 genres, murim, nemesis/rivals/villains, menu camping | **Partial** (Treasure maps, Fishing, 3D Campfires in #17) |
