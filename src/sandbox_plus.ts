import { RNG, hash } from './rng';
import type { Element } from './types';

/**
 * Milestones #42, #43, #44, #45, #46:
 * - Playable Non-Human/Monster Origins, Detective Forensics Corkboard, Body-Swapping, Resolve/Virtues
 * - Racing & Beast Leagues, Cryptids, Live 3D God-Mode
 * - Procedural Dungeon Mini-Plots, WebAudio Voice-Synth, 16x16 Heraldry Studio
 * - Elemental Spell-Weaving, Hitman Disguise, Archaeology, Stock Exchange Ticker, Squad Formations, Hall of Legends
 */

export type OriginId = 'human' | 'vampire_lord' | 'android' | 'lich' | 'dragonkin' | 'symbiote' | 'automaton';

export const ORIGINS: Record<OriginId, { name: string; perk: string; upkeep: string }> = {
	human: { name: 'Mortal Wanderer', perk: 'Balanced skills & trusted in every settlement.', upkeep: 'Standard food & rest.' },
	vampire_lord: { name: 'Vampire Lord', perk: 'Life-drain melee, night speed boost & bat-glide.', upkeep: 'Avoid harsh noon sun; feed in shadows.' },
	android: { name: 'Cyber-Android / Synth', perk: 'Immune to plague/poison & built-in Cyber-Optics.', upkeep: 'Recharge cells at tech depots.' },
	lich: { name: 'Undead Lich', perk: '+40 Max MP, undead allies ignore you, soul-harvest.', upkeep: 'Keep phylactery charged with Echoes.' },
	dragonkin: { name: 'Dragonkin', perk: 'Fire resistance, natural armor & flame breath.', upkeep: 'High stamina appetite.' },
	symbiote: { name: 'Bio-Symbiote', perk: 'Rapid limb regeneration & acid-spit.', upkeep: 'Harvest biomass from fallen foes.' },
	automaton: { name: 'Clockwork Automaton', perk: '+10 natural AC & heavy poise immunity.', upkeep: 'Wind steam-core at forges.' },
};

export interface ForensicsCase {
	id: string;
	title: string;
	suspect: string;
	cluesFound: number;
	cluesNeeded: number;
	solved: boolean;
	reward: number;
}

export interface LegendEntry {
	day: number;
	title: string;
	detail: string;
}

export interface SandboxPlusState {
	origin: OriginId;
	resolve: number; // 0..100
	mentalState: 'steady' | 'stalwart' | 'focused' | 'paranoid' | 'bloodthirsty';
	swappedBodyName: string | null;
	activeCase: ForensicsCase;
	leagueWins: number;
	godMode: boolean;
	heraldryColors: [string, string]; // primary, emblem
	heraldryPattern: 'cross' | 'chevron' | 'star' | 'crown' | 'skull';
	squadFormation: 'vanguard' | 'flank' | 'protect_caster';
	fossilsAssembled: number;
	blueprintsUnlocked: string[];
	stockShares: Record<string, number>;
	legends: LegendEntry[];
}

export function initSandboxPlus(): SandboxPlusState {
	return {
		origin: 'human',
		resolve: 75,
		mentalState: 'steady',
		swappedBodyName: null,
		activeCase: {
			id: 'case_1',
			title: 'Murder at the Gilded Boar',
			suspect: 'Factor Greaves',
			cluesFound: 0,
			cluesNeeded: 3,
			solved: false,
			reward: 320,
		},
		leagueWins: 0,
		godMode: false,
		heraldryColors: ['#8c1e2a', '#e8c450'],
		heraldryPattern: 'crown',
		squadFormation: 'vanguard',
		fossilsAssembled: 0,
		blueprintsUnlocked: [],
		stockShares: {},
		legends: [{ day: 1, title: 'Journey Begun', detail: 'Stepped into the living province of Gloamfall.' }],
	};
}

/** Milestone #44: Procedural Dungeon Mini-Plot generator */
export function dungeonMiniPlot(dungeonId: string, seed: number): { title: string; intro: string; bossTaunt: string } {
	const rng = new RNG(hash('dplot', dungeonId, seed));
	const plots = [
		{ title: 'The Doomed Expedition', intro: 'Shattered lantern-glass and torn guild banners line the entrance. A survivor’s journal warns of something waking below.', bossTaunt: '"Your guildmates screamed louder than you will."' },
		{ title: 'Mutiny in the Vault', intro: 'Barricaded doors and scattered coins tell of a heist gone catastrophically wrong.', bossTaunt: '"Every coin down here belongs to the dead now!"' },
		{ title: 'The Cursed Banquet', intro: 'Long tables still hold silver goblets coated in ash. The guests never left their seats.', bossTaunt: '"Take your place at the eternal table, mortal!"' },
		{ title: 'Rogue AI / Seal Lockdown', intro: 'Emergency runes pulse crimson along the masonry. Automated wards sealed the sector from the inside.', bossTaunt: '"CONTAINMENT BREACH DETECTED. PURGING INTRUDER."' },
	];
	return rng.pick(plots);
}

/** Milestone #45: Elemental Spell-Weaving Fusion */
export function weaveElements(a: Element, b: Element): { name: string; dmgMult: number; effect: string } {
	const pair = [a, b].sort().join('+');
	if (pair === 'fire+frost') return { name: 'Thermal Steam-Burst', dmgMult: 1.55, effect: 'Scalds & blinds nearby foes in steam!' };
	if (pair === 'frost+shock') return { name: 'Brittle Cryo-Shatter', dmgMult: 1.75, effect: 'Shatters frozen armor for massive crit damage!' };
	if (pair === 'arcane+fire') return { name: 'Solar Nova', dmgMult: 1.65, effect: 'Ignites an expanding arcane shockwave!' };
	if (pair === 'arcane+shock') return { name: 'Void Singularity', dmgMult: 1.8, effect: 'Pulls & stuns enemies in a gravity pulse!' };
	return { name: 'Overcharged Surge', dmgMult: 1.4, effect: 'Amplifies raw elemental power!' };
}

/** Milestone #46: Live Guild Stock Exchange Ticker */
export function getMarketTicker(day: number, seed: number): { id: string; name: string; price: number; delta: number }[] {
	const corps = [
		{ id: 'iron_guild', name: 'Ironclad Trade League', base: 48 },
		{ id: 'aether_co', name: 'Aetheris Sky-Shipping', base: 72 },
		{ id: 'cyber_vane', name: 'Vane-Arasaka Security', base: 95 },
		{ id: 'bio_seed', name: 'Mycelia Bio-Strains', base: 54 },
	];
	return corps.map((c, i) => {
		const wave = Math.sin((day + i * 7 + (seed % 19)) * 0.45);
		const prev = Math.sin((day - 1 + i * 7 + (seed % 19)) * 0.45);
		const price = Math.max(12, Math.round(c.base * (1 + wave * 0.35)));
		const prevP = Math.max(12, Math.round(c.base * (1 + prev * 0.35)));
		return { id: c.id, name: c.name, price, delta: price - prevP };
	});
}

/** Milestone #44: Zero-asset Procedural WebAudio Voice-Synth cadence when NPCs speak */
export function speakVoiceSynth(seed: number, genre: string) {
	try {
		const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
		if (!AC) return;
		const ctx = new AC();
		const baseFreq = genre === 'cyberpunk' ? 190 : genre === 'cosmic' ? 320 : 140 + (Math.abs(seed) % 140);
		const wave: OscillatorType = genre === 'cyberpunk' ? 'sawtooth' : genre === 'cosmic' ? 'sine' : 'triangle';
		for (let i = 0; i < 4; i++) {
			const o = ctx.createOscillator();
			const g = ctx.createGain();
			o.type = wave;
			const t = ctx.currentTime + i * 0.065;
			o.frequency.setValueAtTime(baseFreq * (0.85 + ((seed + i * 17) % 10) * 0.04), t);
			g.gain.setValueAtTime(0.045, t);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
			o.connect(g).connect(ctx.destination);
			o.start(t);
			o.stop(t + 0.06);
		}
		setTimeout(() => void ctx.close(), 420);
	} catch {
		/* audio blocked */
	}
}

export function recordLegend(sp: SandboxPlusState, day: number, title: string, detail: string) {
	sp.legends.push({ day, title, detail });
	if (sp.legends.length > 50) sp.legends.shift();
}
