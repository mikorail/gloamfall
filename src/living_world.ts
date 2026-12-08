import { RNG, hash } from './rng';
import type { Climate, OverworldData } from './types';

/**
 * Living Ecology, Ecosystem, Supply-Chain Economy & Continuous Freeroam World Engine.
 * - Real predator/prey ecosystem balances per biome (herds migrate, predators hunt prey)
 * - Dynamic regional supply-chain economy driven by physical caravans & road safety
 * - Live autonomous world pulse (caravans, migrations, shortages, rival delvers)
 */

export interface BiomeEco {
	climate: Climate;
	herbivores: number; // 0..100
	predators: number; // 0..100
	flora: number; // 0..100
	migrationDir: 'N' | 'S' | 'E' | 'W';
}

export interface EconMarket {
	prosperity: number; // 0..100
	grainSupply: number; // 0..100
	oreSupply: number; // 0..100
	caravansActive: number;
	priceIndex: number; // 0.65..1.65
	headline: string;
}

export interface RoadCaravan {
	id: string;
	name: string;
	fromName: string;
	toName: string;
	cargo: string;
	x: number;
	z: number;
	vx: number;
	vz: number;
}

export interface LivingWorldState {
	lastTickDay: number;
	ecology: Record<Climate, BiomeEco>;
	economy: EconMarket;
	recentPulse: string[];
	caravansMet: number;
	huntsWitnessed: number;
}

const CLIMATES: Climate[] = ['temperate', 'moor', 'highland', 'frost', 'mire', 'ash', 'desert'];

export function initLivingWorld(): LivingWorldState {
	const ecology = {} as Record<Climate, BiomeEco>;
	for (const c of CLIMATES) {
		ecology[c] = {
			climate: c,
			herbivores: c === 'temperate' ? 78 : c === 'ash' || c === 'desert' ? 28 : 56,
			predators: c === 'frost' || c === 'highland' ? 62 : 44,
			flora: c === 'temperate' || c === 'mire' ? 84 : c === 'ash' || c === 'desert' ? 24 : 58,
			migrationDir: 'E',
		};
	}
	return {
		lastTickDay: 1,
		ecology,
		economy: {
			prosperity: 65,
			grainSupply: 70,
			oreSupply: 62,
			caravansActive: 14,
			priceIndex: 1.0,
			headline: 'Overland tradeways are open; merchant caravans travel between major burgs.',
		},
		recentPulse: ['The wilderness teems with migrating herds, stalking predators, and roadside caravans.'],
		caravansMet: 0,
		huntsWitnessed: 0,
	};
}

/** Classifies whether a monster type is prey (herbivore/grazer) or apex predator for live 3D food-chain AI */
export function ecoDiet(monsterType: string): 'prey' | 'predator' | 'neutral' {
	if (monsterType === 'boar' || monsterType === 'rat' || monsterType === 'slime') return 'prey';
	if (monsterType === 'wolf' || monsterType === 'bear' || monsterType === 'spider' || monsterType === 'wyvern' || monsterType === 'drake' || monsterType === 'harpy' || monsterType === 'rad_scorpion') {
		return 'predator';
	}
	return 'neutral';
}

/** Update ecosystem when player or predator kills a creature in the wild */
export function recordEcoKill(lw: LivingWorldState, climate: Climate, monsterType: string): string | null {
	const eco = lw.ecology[climate];
	if (!eco) return null;
	const diet = ecoDiet(monsterType);
	if (diet === 'predator') {
		eco.predators = Math.max(5, eco.predators - 4);
		eco.herbivores = Math.min(100, eco.herbivores + 3);
		if (eco.predators < 20) return `Ecology (${climate}): Predator decline lets herbivore herds surge across the region.`;
	} else if (diet === 'prey') {
		eco.herbivores = Math.max(5, eco.herbivores - 4);
		if (eco.herbivores < 22) return `Ecology (${climate}): Scarce prey drives hungry predators closer to the roads!`;
	}
	return null;
}

/** Autonomous daily living-world simulation tick: ecology balance, migrations, caravan economy */
export function tickLivingWorld(lw: LivingWorldState, world: OverworldData, day: number): string | null {
	if (day <= lw.lastTickDay) return null;
	lw.lastTickDay = day;
	const rng = new RNG(hash(world.seed, 'living_world', day));

	// 1. Lotka-Volterra-inspired ecological oscillation per biome
	for (const c of CLIMATES) {
		const e = lw.ecology[c];
		const floraGrow = Math.round((100 - e.flora) * 0.08 - e.herbivores * 0.04);
		e.flora = Math.max(10, Math.min(100, e.flora + floraGrow));
		const herbDelta = Math.round((e.flora - 45) * 0.06 - (e.predators - 35) * 0.05);
		e.herbivores = Math.max(10, Math.min(100, e.herbivores + herbDelta));
		const predDelta = Math.round((e.herbivores - 48) * 0.05 - 1);
		e.predators = Math.max(10, Math.min(100, e.predators + predDelta));
		if (day % 12 === 0) e.migrationDir = rng.pick(['N', 'S', 'E', 'W']);
	}

	// 2. Dynamic Supply-Chain Economy
	const ec = lw.economy;
	const caravanRoll = rng.next();
	let news: string | null = null;
	if (caravanRoll < 0.25 && world.settlements.length >= 2) {
		const a = rng.pick(world.settlements);
		const b = rng.pick(world.settlements);
		ec.grainSupply = Math.min(100, ec.grainSupply + 5);
		ec.prosperity = Math.min(100, ec.prosperity + 2);
		ec.priceIndex = Math.max(0.7, Math.min(1.55, 1.35 - ec.prosperity * 0.005));
		news = `Living Economy: Merchant convoy from ${a.name} reached ${b.name} — local goods plentiful (Price Index ${Math.round(ec.priceIndex * 100)}%).`;
	} else if (caravanRoll > 0.84 && world.settlements.length >= 2) {
		const a = rng.pick(world.settlements);
		ec.oreSupply = Math.max(15, ec.oreSupply - 7);
		ec.prosperity = Math.max(20, ec.prosperity - 3);
		ec.priceIndex = Math.max(0.7, Math.min(1.55, 1.35 - ec.prosperity * 0.005));
		news = `Living Economy: Outlaws raided a supply caravan near ${a.name}! Market prices tighten.`;
	} else if (day % 7 === 0) {
		const cl = rng.pick(CLIMATES);
		news = `Living Ecology: Wildlife herds in ${cl} lands are migrating ${lw.ecology[cl].migrationDir} following fresh grazing.`;
	}

	if (news) {
		ec.headline = news;
		lw.recentPulse.push(`Day ${day}: ${news}`);
		if (lw.recentPulse.length > 24) lw.recentPulse.shift();
	}
	return news;
}
