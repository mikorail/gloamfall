import { REAGENTS } from './items';
import { MONSTERS, POOLS } from './monsters';
import { RNG, hash } from './rng';
import { S } from './state';
import type { GuildId, Quest } from './types';

const RELICS = ['Idol', 'Chalice', 'Reliquary', 'Signet', 'Codex', 'Crown', 'Tome', 'Censer'];
const OWNERS = ['Saint Orrin', 'the Pale King', 'Vessa the Lost', 'House Harrowmere', 'the Ashen Choir', 'Archmage Vey'];

export const MAIN_QUESTS: Omit<Quest, 'have' | 'done'>[] = [
	{
		id: 'mq_1',
		kind: 'main',
		mainAct: 1,
		dungeon: 'crypt',
		title: 'I. The Fractured Seal',
		desc: 'The royal courier reports dark tremors beneath Mossgrave Crypt. Recover the First Seal Shard from its deepest hall.',
		need: 1,
		rewardGold: 150,
		rewardXp: 90,
		rewardRep: 12,
	},
	{
		id: 'mq_2',
		kind: 'main',
		mainAct: 2,
		dungeon: 'caves',
		title: 'II. Echoes in the Dark',
		desc: 'Goblin raiders carried the Second Seal Shard into Hollowfang Caves. Descend and reclaim it.',
		need: 1,
		rewardGold: 260,
		rewardXp: 150,
		rewardRep: 15,
	},
	{
		id: 'mq_3',
		kind: 'main',
		mainAct: 3,
		dungeon: 'cistern',
		title: 'III. The Drowned Covenant',
		desc: 'A traitor hid the Third Seal Shard in the Sunken Cisterns of Vael. Travel there on the Overworld map (O) and seize it.',
		need: 1,
		rewardGold: 380,
		rewardXp: 220,
		rewardRep: 18,
	},
	{
		id: 'mq_4',
		kind: 'main',
		mainAct: 4,
		dungeon: 'forge',
		title: 'IV. Reforge the Ward',
		desc: 'Carry the three shards to Cindermaw Forge and defeat its guardian to temper the Sovereign Seal.',
		need: 1,
		rewardGold: 520,
		rewardXp: 320,
		rewardRep: 22,
	},
	{
		id: 'mq_5',
		kind: 'main',
		mainAct: 5,
		dungeon: 'glacier',
		title: 'V. The Pale Sovereign',
		desc: 'Enter Rimeheart Vault in the frozen north, shatter the Pale Sovereign, and restore the province of Gloamfall.',
		need: 1,
		rewardGold: 1200,
		rewardXp: 650,
		rewardRep: 35,
	},
];

export function nextMainQuest(): Quest | null {
	if (S.mainAct >= MAIN_QUESTS.length) return null;
	const def = MAIN_QUESTS[S.mainAct];
	if (S.quests.some((q) => q.id === def.id) || S.done.includes(def.id)) return null;
	// Map dungeon id safely if imported Realmforge world replaced base dungeons
	const dList = S.world.dungeons;
	const d = dList.find((x) => x.id === def.dungeon) ?? dList[S.mainAct % dList.length];
	return {
		...def,
		dungeon: d.id,
		desc: d.id === def.dungeon ? def.desc : `${def.desc} (Located at ${d.name})`,
		have: 0,
		done: false,
	};
}

export function board(day: number, guild: GuildId = 'fighters'): Quest[] {
	const rng = new RNG(hash('board', day, S.settlementId, guild));
	const out: Quest[] = [];
	const dList = S.world.dungeons;
	const sList = S.world.settlements;

	for (let i = 0; i < 4; i++) {
		const d = rng.pick(dList);
		const id = `d${day}_${S.settlementId}_${guild}_${i}`;
		const roll = rng.next();

		if (guild === 'temple' && roll < 0.5) {
			const undead = ['skeleton', 'wraith', 'drowned', 'lich'].filter((u) => POOLS[d.theme].includes(u));
			const target = undead.length ? rng.pick(undead) : rng.pick(POOLS[d.theme]);
			const need = rng.int(3, 5) + Math.min(3, d.diff);
			out.push({
				id,
				kind: 'slay',
				guild,
				dungeon: d.id,
				target,
				need,
				have: 0,
				done: false,
				title: `Purge ${MONSTERS[target].name}s`,
				desc: `Temple decree: slay ${need} ${MONSTERS[target].name}s in ${d.name}.`,
				rewardGold: need * (14 + d.diff * 9),
				rewardXp: need * 7 * d.diff,
				rewardRep: 10,
			});
		} else if (guild === 'mages' && roll < 0.45) {
			const reag = rng.pick(REAGENTS);
			const need = rng.int(2, 4);
			out.push({
				id,
				kind: 'gather',
				guild,
				target: reag.id,
				need,
				have: 0,
				done: false,
				title: `Gather ${reag.name}`,
				desc: `Bring ${need} ${reag.name} to the Mages Guild for arcane research.`,
				rewardGold: need * 38,
				rewardXp: need * 22,
				rewardRep: 10,
			});
		} else if (roll < 0.25 && sList.length > 1) {
			const dest = rng.pick(sList.filter((s) => s.id !== S.settlementId));
			out.push({
				id,
				kind: 'deliver',
				guild,
				settlement: dest.id,
				need: 1,
				have: 0,
				done: false,
				title: `Courier to ${dest.name}`,
				desc: `Deliver a sealed dispatch to ${dest.name} (${dest.region}). Travel via the Overworld (W).`,
				rewardGold: 85 + Math.round(Math.hypot(dest.x - (sList.find((x) => x.id === S.settlementId)?.x ?? 0), dest.y) * 8),
				rewardXp: 45,
				rewardRep: 8,
			});
		} else if (roll < 0.65) {
			const pool = POOLS[d.theme].filter((m) => m !== 'wraith' || d.diff > 1);
			const target = rng.pick(pool);
			const need = rng.int(3, 5) + Math.min(3, d.diff);
			out.push({
				id,
				kind: 'slay',
				guild,
				dungeon: d.id,
				target,
				need,
				have: 0,
				done: false,
				title: `Cull the ${MONSTERS[target].name}s`,
				desc: `Slay ${need} ${MONSTERS[target].name}s in ${d.name}.`,
				rewardGold: need * (12 + d.diff * 8),
				rewardXp: need * 6 * d.diff,
				rewardRep: 9,
			});
		} else {
			const relic = `${rng.pick(RELICS)} of ${rng.pick(OWNERS)}`;
			out.push({
				id,
				kind: 'retrieve',
				guild,
				dungeon: d.id,
				need: 1,
				have: 0,
				done: false,
				title: `Recover the ${relic}`,
				desc: `Bring back the ${relic} from the deepest hall of ${d.name}.`,
				rewardGold: 95 + d.diff * 80,
				rewardXp: 35 + d.diff * 40,
				rewardRep: 12,
			});
		}
	}
	return out.filter((q) => !S.done.includes(q.id) && !S.quests.some((a) => a.id === q.id));
}

export function relicName(q: Quest): string {
	if (q.kind === 'main') return `Seal Shard (${q.title.split('.')[0]})`;
	return q.title.replace('Recover the ', '');
}
