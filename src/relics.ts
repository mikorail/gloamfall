import { nextUid } from './items';
import { RNG, hash } from './rng';
import type { Attrs, EquipSlot, Item, OverworldData, WorldArtifact } from './types';

export type RelicPassive = 'soulCapture' | 'emberAura' | 'undeadBane' | 'wardProc' | 'bloodRally' | 'voidSight';

export interface LegendaryMeta {
	id: string;
	name: string;
	slot: EquipSlot;
	kind: 'weapon' | 'armor' | 'shield' | 'jewelry' | 'bow';
	wtype?: 'dagger' | 'sword' | 'mace' | 'axe' | 'staff' | 'bow';
	dmg?: [number, number];
	arm?: number;
	stat: keyof Attrs;
	statVal: number;
	passive: RelicPassive;
	passiveDesc: string;
	lore: string;
	trickForm?: { name: string; dmg: [number, number]; reach: number; speed: number };
}

export const BESPOKE_LEGENDARIES: LegendaryMeta[] = [
	{
		id: 'leg_dawnbreaker',
		name: 'Dawnbreaker, Seal-Cleaver',
		slot: 'weapon',
		kind: 'weapon',
		wtype: 'sword',
		dmg: [18, 32],
		stat: 'str',
		statVal: 5,
		passive: 'undeadBane',
		passiveDesc: '+50% damage vs undead & embers ignite struck foes.',
		lore: 'Forged in the first sunrise after the Shattering. Its fuller still hums with the oaths of knights who never returned from the deep.',
		trickForm: { name: 'Dawnbreaker (Radiant Greatsword)', dmg: [24, 42], reach: 2.1, speed: 0.62 },
	},
	{
		id: 'leg_saw_cleaver',
		name: 'Ashen Saw-Cleaver',
		slot: 'weapon',
		kind: 'weapon',
		wtype: 'axe',
		dmg: [16, 29],
		stat: 'agi',
		statVal: 4,
		passive: 'bloodRally',
		passiveDesc: 'Doubles Bloodborne Rally health regain on aggressive strikes.',
		lore: 'A serrated hunter’s blade hinged at the tang. When snapped open, its reach turns narrow alleys into slaughterhouses.',
		trickForm: { name: 'Ashen Saw-Halberd (Extended)', dmg: [20, 36], reach: 2.3, speed: 0.58 },
	},
	{
		id: 'leg_eclipse_fang',
		name: 'Eclipse Fang',
		slot: 'weapon',
		kind: 'weapon',
		wtype: 'dagger',
		dmg: [14, 24],
		stat: 'agi',
		statVal: 6,
		passive: 'soulCapture',
		passiveDesc: 'Backstabs & crits restore +12 MP and +25% extra Souls/Echoes.',
		lore: 'Carved from a fallen star-shard and wrapped in silk from the Veiled Conclave. Shadows bend toward its edge.',
		trickForm: { name: 'Eclipse Whip-Chain', dmg: [15, 27], reach: 2.4, speed: 0.44 },
	},
	{
		id: 'leg_aegis_seal',
		name: 'Aegis of the First Seal',
		slot: 'offhand',
		kind: 'shield',
		arm: 18,
		stat: 'end',
		statVal: 5,
		passive: 'wardProc',
		passiveDesc: 'Widens Parry window and reflects shock damage on timed blocks.',
		lore: 'Battered by dragon-fire and siege rams alike, yet its silver rim has never once cracked.',
	},
	{
		id: 'leg_ash_crown',
		name: 'Crown of the Ash-King',
		slot: 'head',
		kind: 'armor',
		arm: 14,
		stat: 'int',
		statVal: 5,
		passive: 'emberAura',
		passiveDesc: 'Grants +15 Max MP and sears adjacent attackers with ember aura.',
		lore: 'Worn by the last sovereign before the cinder-storms. Whispers of forgotten decrees linger inside the iron band.',
	},
	{
		id: 'leg_void_lens',
		name: 'Eye of the Unseen Choir',
		slot: 'amulet',
		kind: 'jewelry',
		stat: 'int',
		statVal: 6,
		passive: 'voidSight',
		passiveDesc: '+15 Insight, reveals secret doors & invisible foes.',
		lore: 'A pale iris suspended in dark silver. Those who gaze through it hear distant bells ringing from beneath the sea.',
	},
];

export function legendaryToItem(meta: LegendaryMeta): Item {
	return {
		uid: nextUid(),
		kind: meta.kind,
		slot: meta.slot,
		name: `★ ${meta.name}`,
		value: 950,
		weight: meta.kind === 'jewelry' ? 0.3 : meta.kind === 'weapon' ? 5.0 : 6.5,
		tier: 7,
		dmg: meta.dmg,
		arm: meta.arm,
		speed: meta.wtype === 'dagger' ? 0.32 : 0.46,
		reach: meta.wtype === 'dagger' ? 1.35 : 1.75,
		wtype: meta.wtype,
		enchant: {
			stat: meta.stat,
			statVal: meta.statVal,
			bonusDmg: meta.dmg ? 6 : undefined,
			element: meta.passive === 'emberAura' || meta.passive === 'undeadBane' ? 'fire' : 'arcane',
		},
		reagentId: `legendary:${meta.id}`,
		lore: `${meta.lore} [${meta.passiveDesc}]`,
		passive: meta.passive,
		trickForm: meta.trickForm,
	};
}

export function worldArtifactToItem(art: WorldArtifact): Item {
	const isWep = /sword|blade|axe|spear|bow|hammer|staff|dagger|lance/i.test(art.kind + ' ' + art.name);
	const isShield = /shield|aegis|buckler/i.test(art.kind + ' ' + art.name);
	const isHelm = /crown|helm|mask|circlet/i.test(art.kind + ' ' + art.name);
	const isArmor = /mail|plate|cloak|robe|cuirass|mantle/i.test(art.kind + ' ' + art.name);
	const slot: EquipSlot = isWep ? 'weapon' : isShield ? 'offhand' : isHelm ? 'head' : isArmor ? 'body' : 'amulet';
	const kind: Item['kind'] = isWep ? 'weapon' : isShield ? 'shield' : isHelm || isArmor ? 'armor' : 'jewelry';
	const passives: RelicPassive[] = ['soulCapture', 'emberAura', 'undeadBane', 'wardProc', 'bloodRally', 'voidSight'];
	const passive = passives[Math.abs(hash(art.id, art.name)) % passives.length];
	return {
		uid: nextUid(),
		kind,
		slot,
		name: `★ ${art.name}`,
		value: 850 + art.val * 80,
		weight: kind === 'jewelry' ? 0.4 : 4.5,
		tier: 7,
		dmg: isWep ? [16 + art.val, 28 + art.val * 2] : undefined,
		arm: isShield || isHelm || isArmor ? 10 + art.val * 2 : undefined,
		speed: isWep ? 0.44 : undefined,
		reach: isWep ? 1.7 : undefined,
		wtype: isWep ? 'sword' : undefined,
		enchant: { stat: art.stat, statVal: Math.max(3, art.val), bonusDmg: isWep ? 5 : undefined, element: 'arcane' },
		reagentId: `artifact:${art.id}`,
		lore: art.lore || `An ancient relic of ${art.kind}, whispered of in the chronicles.`,
		passive,
		trickForm: isWep ? { name: `${art.name} (Awakened Form)`, dmg: [20 + art.val, 35 + art.val * 2], reach: 2.2, speed: 0.56 } : undefined,
	};
}

/** Pick an unfound Realmforge WorldArtifact or bespoke Legendary for a dungeon vault / treasure hoard */
export function claimVaultLegendary(world: OverworldData, seedKey: string): Item {
	const unfound = world.artifacts.filter((a) => !a.found);
	if (unfound.length > 0) {
		const rng = new RNG(hash(world.seed, seedKey));
		const art = rng.pick(unfound);
		art.found = true;
		return worldArtifactToItem(art);
	}
	const rng = new RNG(hash(world.seed, seedKey, 'leg'));
	return legendaryToItem(rng.pick(BESPOKE_LEGENDARIES));
}

export function playerHasPassive(eq: Record<EquipSlot, Item | null>, passive: RelicPassive): boolean {
	for (const it of Object.values(eq)) {
		if (it?.passive === passive) return true;
	}
	return false;
}
