# Mods

Load a mod from the Ventures panel (`'`), Mods tab. A mod is one JSON file:

```json
{
  "name": "Marsh Things",
  "items": [{ "kind": "weapon", "name": "Reed Blade", "value": 80, "weight": 2, "tier": 2, "dmg": [5, 11], "wtype": "sword" }],
  "monsters": [{ "id": "mire_hound", "name": "Mire Hound", "hp": 24, "dmg": [3, 8], "speed": 2.2, "xp": 18, "minL": 0, "size": 0.7, "aggro": 9, "like": "wolf" }],
  "quests": [{ "title": "Hounds in the reeds", "desc": "Put down three wolves.", "target": "wolf", "need": 3, "rewardGold": 90, "rewardXp": 60 }]
}
```

- `items.kind`: weapon, armor, shield, bow, jewelry, potion, material. Items are sold in the Mods tab.
- `monsters.like`: an existing creature whose art it borrows. `id` uses lowercase letters, digits and `_`.
- `quests.target`: a creature id to slay. Out-of-range numbers are clamped.
