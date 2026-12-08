# Gloamfall art prompts (Nano Banana / Gemini)

Prompts for replacing or converting game art in one consistent style, in a form the game can recolour and mirror into many variants.

> v2: batch sheets, missing creatures, townsfolk, bosses, props, decals, skies and trees are in sections 9–11.
>
> The art set has since grown to numbered files (`spr_brute_01`, `tex_wall_01` ...). The file tables in sections 5 and 7 describe the original twelve. A new creature painting joins the game through `FAMILIES` in `src/liveries.ts`.

## 1. How to use

1. Make the **style anchor** (section 3) once. Save it. Attach it to every later request.
2. One image per request: **style block** + **asset prompt**.
3. To convert an existing picture, also attach the old file and use the **convert prompt** (section 6).
4. Check it (section 8), convert it (section 12, or section 9 for a 4×4 sheet), reload the game.
5. Keep your full-size originals outside `public/`.

## 2. What the game does to your art

| Step | Textures | Sprites |
| --- | --- | --- |
| File | 256×256 WebP | 256×256 WebP |
| In game (Pixel Art Look on) | reduced to 64×64 | reduced to 64×64, edges made fully solid or clear |
| Recolour | hue shifted, saturation and brightness varied | hue shifted any amount up to 360°, brightness varied |
| Mirroring | left-right; cobble and grass also top-bottom | left-right |
| Extras | ivy patches or a dark base drawn on variants | coloured glow, horns, wings, wounds added around the outline |
| Background | none | magenta keyed out |

So: bold shapes that survive 64 pixels, no lettering, no baked-in sunlight from one side, nothing that only makes sense in one colour or one direction.

To keep more detail, raise `ART_SIZE` in `src/pixel.ts` from 64 to 128. Townsfolk are drawn by code at 64, so they will then look coarser than the painted art.

## 3. Style anchor (make first)

```
Create a style reference sheet for a first-person fantasy role-playing game, in 16-bit era pixel art.
Square image, flat solid pure magenta (#FF00FF) background.
Show, spaced well apart: one human villager, one armoured knight, one orc, one patch of stone wall,
one patch of cobblestone, one patch of grass.
Style: crisp hand-placed pixel art on a 64x64 grid scaled up with hard square pixels, no smoothing.
Palette: muted, earthy, limited to about 32 colours; deep umber shadows, warm ochre mid tones,
pale parchment highlights; cool slate blue-grey for metal and stone.
Shading: 3 tones per material, soft even light from the front and slightly above.
Outline: 1 pixel near-black (#0E0A0C) around characters, none around surfaces.
No text, no border, no watermark, no drop shadow.
```

Regenerate until you like it. Everything else copies this sheet.

## 4. Style block (paste at the top of every request)

```
Match the attached style reference exactly: same pixel size, palette, shading steps and outline.
16-bit pixel art on a 64x64 grid, scaled up with hard square pixels. No anti-aliasing, no blur,
no gradients, no photographic detail. Muted earthy limited palette, 3 tones per material,
even front light. No text, letters, numbers, logos, watermark or border.
```

## 5. Asset prompts

### 5.1 Character and monster sprites

Template:

```
[STYLE BLOCK]
Game sprite: {SUBJECT}.
Single figure, full body, facing the viewer straight on, standing in a neutral ready pose.
Centred. Figure fills about 90% of the height; feet touch the very bottom of the image.
Leave all four corners empty. Width of the figure at most 85% of the image.
Background: one flat solid pure magenta #FF00FF, edge to edge. No ground, no shadow, no glow,
no particles, no scenery.
Do not use magenta, pink or purple anywhere on the figure.
Bold readable silhouette: limbs and weapon clearly separated from the body.
1 pixel near-black outline. Square 1:1 image.
```

| File | `{SUBJECT}` | Also used, recoloured, for |
| --- | --- | --- |
| `spr_villager.webp` | a common townsperson in a plain tunic, belt and boots | crowd variants |
| `spr_knight.webp` | a knight in full plate with sword and round shield | guards, field boss, invader |
| `spr_mage.webp` | a hooded mage in long robes holding a staff | necromancer, vampire lord |
| `spr_orc.webp` | a broad orc warrior with a cleaver and scrap armour | goblin, ogre, minotaur, frost giant, golem |
| `spr_skeleton.webp` | a skeleton soldier with rusted sword and broken shield | wraith, lich, drowned |
| `spr_dragon.webp` | a winged dragon, front view, wings half spread, standing | wyvern, drake, harpy, phoenix, gargoyle, imp, void horror |

Because one picture serves many creatures, keep the six generic. Use mid-saturation colours: greys barely change when hue shifted, and very bright colours turn garish.

### 5.2 Surfaces

Template:

```
[STYLE BLOCK]
Seamless tileable game texture: {SURFACE}.
Flat front-on view, no perspective, fills the whole square edge to edge.
The left edge continues exactly into the right edge and the top edge into the bottom edge.
Even flat lighting: no light direction, no vignette, no darker corners, no cast shadows.
Detail spread evenly with no single standout feature that would show repetition.
Large shapes at least 6 pixels wide on the 64x64 grid. Medium brightness. Square 1:1 image.
```

| File | `{SURFACE}` | Also used, recoloured, for |
| --- | --- | --- |
| `tex_medieval_wall.webp` | timber-framed house wall, plaster panels between dark beams, one small shuttered window, stone footing along the bottom | house walls, steam walls |
| `tex_castle_wall.webp` | large weathered stone blocks with mortar lines | city and dungeon walls, moss, ruin, rock, fire, ice, wasteland |
| `tex_roof.webp` | rows of overlapping roof tiles, horizontal courses | red, slate, thatch, copper roofs |
| `tex_cobble.webp` | tightly packed rounded cobblestones seen from directly above | roads, plazas, all dungeon floors |
| `tex_grass.webp` | short meadow grass seen from directly above | ground, mud, tree leaves, hedges |
| `tex_cyber_wall.webp` | riveted dark metal panels with thin cable runs and small indicator lights | cyber, bio, cosmic walls |

Exceptions: the house wall is never flipped top to bottom, so its footing may stay at the bottom, and its top and bottom edges need not match. Roof courses must stay horizontal.

## 6. Convert prompt (restyle an existing picture)

Attach the style anchor first, the old picture second.

```
Redraw the second image in the exact style of the first (the style reference).
Keep the second image's subject, pose, framing, proportions and composition.
Change only the rendering: 64x64 pixel grid with hard square pixels, the reference palette,
3 tones per material, even front light.
{For a sprite: flat solid pure magenta #FF00FF background, 1 pixel near-black outline, no shadow.}
{For a texture: stays seamlessly tileable, edge to edge, no perspective.}
No text, watermark or border.
```

## 7. Generating many variants

### 7.1 What works with no code change

Replacing the 12 files. The game already multiplies them: up to 48 wall and 24 roof variants per building style, and recoloured, mirrored creature variants.

### 7.2 New pictures (need a small code change)

Name new files `spr_<category>_<nn>.webp`.

- More creature or people masters: add paths to the lists in `NB_SPR_MASTERS` (`src/sprites.ts`). Categories: `human`, `guard`, `mage`, `undead`, `orc`, `dragon`, `monster`.
- A named creature with its own art (wolf, spider, boar, bear, slime...): add `name: { url: '/assets/spr_name.webp' }` to `FILE_SPRITE_MAP`.
- More wall or roof masters per category: `NB_TEX_MASTERS` holds one path per key today, so this needs code.
- Townsfolk (`src/folk.ts`) and 3D animals and trees are drawn by code; pictures cannot replace them without new code.

### 7.3 Batch prompt

Fill the slots from the lists; change one or two slots at a time.

```
[STYLE BLOCK]
Game sprite: a {BUILD} {PEOPLE} {ROLE} wearing {OUTFIT}, holding {ITEM}.
[rest of the sprite template from 5.1]
```

| Slot | Values |
| --- | --- |
| BUILD | slight, average, stocky, tall, hunched |
| PEOPLE | human, dwarf, elf, orc, lizardfolk, bird-headed |
| ROLE | farmer, merchant, guard, priest, scholar, bandit, sailor, miner |
| OUTFIT | patched wool, leather apron, ringmail, long robe, fur cloak, quilted coat |
| ITEM | basket, hammer, spear, lantern, book, nothing |

For a surface family:

```
[STYLE BLOCK]
Seamless tileable game texture: {MATERIAL} {STRUCTURE}, {CONDITION}.
[rest of the surface template from 5.2]
```

| Slot | Values |
| --- | --- |
| MATERIAL | sandstone, granite, brick, timber, mud, coral stone, iron |
| STRUCTURE | wall of blocks, plank wall, woven panel, tiled floor |
| CONDITION | well kept, cracked, mossy, soot stained, frosted |

Stay consistent: same anchor attached every time, a new chat every 10 or so images (style drifts in long chats), and compare each result beside the anchor.

## 8. Checklist before accepting

Sprite:
- [ ] Corners are flat magenta, the same colour all round
- [ ] No magenta, pink or purple on the figure (it is removed or greyed)
- [ ] Feet at the bottom edge, nothing cropped
- [ ] One figure, no shadow, no ground
- [ ] Still readable shrunk to 64×64

Texture:
- [ ] No seam in the 2×2 preview below
- [ ] No obvious repeating blob
- [ ] No lighting from one side
- [ ] Looks right mirrored

## 9. Batch sheets (16 pictures per request)

One request can give 16 pictures on a 4×4 sheet. `scripts/slice-sheet.sh` cuts it into numbered files.

```
[STYLE BLOCK]
A 4x4 grid sheet of 16 separate game sprites, each centred in its own equal square cell.
Every cell: flat solid pure magenta #FF00FF background, one full-body figure facing the viewer,
feet on the bottom edge of the cell, nothing crossing into a neighbouring cell.
No grid lines, no gaps of another colour, no labels or numbers.
The 16 figures: {LIST OF 16}.
```

Then:

```bash
./scripts/slice-sheet.sh ~/Downloads/sheet.png spr_beast 17
```

That writes `spr_beast_17.webp` … `spr_beast_32.webp`. Use a 3×3 sheet by adding `3` as a last argument. If edges of the next cell show, raise the trim: `INSET=12 scripts/slice-sheet.sh ...`.

### 9.1 Sheet lists

**Missing creatures** (one sheet, prefix `spr_beast`, from 17):
a wild boar, a brown bear, a giant rat, a green slime blob, a treasure-chest mimic with teeth, a shark standing on its tail fin, a kraken with raised tentacles, a walking tree treant, a giant scorpion, a dire wolf, a cave troll, a swamp hag, a mushroom man, a fire elemental, an ice elemental, a giant beetle.

**Townsfolk** (prefix `spr_folk`, 16 per sheet, one sheet per people):
use the batch slots in 7.3 with PEOPLE fixed, e.g. 16 dwarves: farmer, smith, guard, priest, merchant, miner, child, elder, scholar, bard, cook, hunter, sailor, beggar, noble, innkeeper.

**Dungeon bosses** (prefix `spr_boss`, one per theme, large and ornate):
crypt: a crowned lich on a bone throne-stance · cave: a blind cave wyrm · ruin: a stone colossus · water: a drowned sea king · fire: a molten demon lord · ice: a frost queen · cyber: a chrome war-machine · steam: a brass clockwork titan · waste: a mutant warlord · bio: a pulsing flesh-hive · cosmic: a many-eyed star horror.
Ask for "large and ornate, fills the cell": bosses are shown at 128 pixels.

**Props** (prefix `spr_prop`): barrel, crate, market stall, hand cart, hanging shop sign, roadside shrine, well, haystack, anvil, cauldron, signpost, lamp post, grave stone, woodpile, banner pole, beehive.

## 10. Surfaces beyond walls

**Decals** (sprite template, magenta background, prefix `dec_`): a crack, a patch of moss, a blood splash, a scorch mark, a soot streak. Flat, seen straight on, soft-edged shapes that will be laid over walls.

**Skyboxes** (one per biome, 1024×512, prefix `sky_`):

```
[STYLE BLOCK]
A wide panoramic sky for a game skybox, 2:1 image. The horizon line at the exact middle,
only sky and very distant {LANDSCAPE} silhouettes below it, sky colours for {TIME OF DAY}.
Left edge continues seamlessly into the right edge. No sun disc, no text.
```

**Trees and plants** (sprite template, prefix `spr_tree`): oak, pine, willow, birch, palm, dead tree, giant mushroom, bush, tall grass clump, cactus, fern, reed bed. Ask for "the trunk base on the bottom edge".

The game already recolours and pastes on parts. What needs code once the art exists: townsfolk, props, bosses, decals, skyboxes and trees each need a short entry wiring the new files in (like `FAMILIES`).

## 11. Checking new art in game

Esc → **Art gallery** shows every painting in all 16 liveries, plus pasted-on kit (hats, weapons, shields, capes), crypt and fire tints, and the 128-pixel close-up size.

- A red "pink pixels left" note means backdrop survived the cut-out: regenerate with a cleaner magenta, or keep pink off the figure.
- Click a picture to mark it bad; **List marked** gives the list to paste back to Claude.

## 12. Convert and install

Run from the folder holding your downloads. Back up the old files first.

```bash
cp -R ./public/assets ~/Downloads/gloamfall-assets-backup
```

Preview tiling (textures):

```bash
ffmpeg -y -i in.png -filter_complex "[0]split=4[a][b][c][d];[a][b]hstack[t];[c][d]hstack[u];[t][u]vstack" tiled.png
```

Convert to the game's format:

```bash
cwebp -q 92 -resize 256 256 in.png -o ./public/assets/spr_orc.webp
```

Reload the game. Judge it in game, not in the image viewer.
