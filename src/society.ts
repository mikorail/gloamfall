import type { GuildId, Item, Player } from './types';

export interface GuildState {
	joined: boolean;
	rank: number; // 0..5
	rep: number;
}

export interface BankState {
	balance: number;
	loan: number;
	loanDueDay: number;
	lastInterestDay: number;
}

export interface SocietyState {
	guilds: Record<GuildId, GuildState>;
	regionRep: Record<string, number>;
	bounty: number;
	crimes: number;
	bank: BankState;
	houses: string[]; // settlement IDs where player owns a house
	houseStash: Record<string, Item[]>;
	hasHorse: boolean;
	hasWagon: boolean;
	hasShip: boolean;
	wagonStash: Item[];
}

export const GUILD_INFO: Record<GuildId, { name: string; ranks: string[]; blurb: string }> = {
	fighters: {
		name: 'Fighters Guild',
		ranks: ['Apprentice', 'Journeyman', 'Swordsman', 'Protector', 'Defender', 'Master'],
		blurb: 'Mercenary contracts, martial training, and heavy steel.',
	},
	mages: {
		name: 'Mages Guild',
		ranks: ['Novice', 'Apprentice', 'Evoker', 'Conjurer', 'Warlock', 'Archmage'],
		blurb: 'Spellbook sales, Spellmaker, and item Enchanting.',
	},
	thieves: {
		name: 'Thieves Guild',
		ranks: ['Footpad', 'Cutpurse', 'Burglar', 'Shadowfoot', 'Master Thief', 'Guildmaster'],
		blurb: 'Lockpicks, fencing stolen goods, and stealth contracts.',
	},
	temple: {
		name: 'Temple of the Dawn',
		ranks: ['Initiate', 'Acolyte', 'Adept', 'Curate', 'Canon', 'Patriarch'],
		blurb: 'Healing, curing, blessings, and undead-slaying decrees.',
	},
};

export function initialSociety(silverTongue = false): SocietyState {
	const baseRep = silverTongue ? 10 : 0;
	return {
		guilds: {
			fighters: { joined: false, rank: 0, rep: baseRep },
			mages: { joined: false, rank: 0, rep: baseRep },
			thieves: { joined: false, rank: 0, rep: baseRep },
			temple: { joined: false, rank: 0, rep: baseRep },
		},
		regionRep: { Gloamshire: baseRep },
		bounty: 0,
		crimes: 0,
		bank: { balance: 0, loan: 0, loanDueDay: 0, lastInterestDay: 1 },
		houses: [],
		houseStash: {},
		hasHorse: false,
		hasWagon: false,
		hasShip: false,
		wagonStash: [],
	};
}

export function guildRankName(soc: SocietyState, id: GuildId): string {
	const g = soc.guilds[id];
	if (!g?.joined) return 'Outsider';
	return GUILD_INFO[id].ranks[Math.min(5, g.rank)];
}

export function addGuildRep(soc: SocietyState, id: GuildId, delta: number): string | null {
	const g = soc.guilds[id];
	if (!g) return null;
	g.rep += delta;
	if (!g.joined) return null;
	const targetRank = Math.min(5, Math.floor(Math.max(0, g.rep) / 25));
	if (targetRank > g.rank) {
		g.rank = targetRank;
		return `Promoted in ${GUILD_INFO[id].name} to ${GUILD_INFO[id].ranks[g.rank]}!`;
	}
	return null;
}

export function buyPriceMult(p: Player, rep: number): number {
	const merc = p.skills?.mercantile ?? 10;
	const st = p.traits?.includes('silverTongue') ? 0.15 : 0;
	return Math.max(0.55, 1.1 - merc * 0.004 - rep * 0.002 - st);
}

export function sellPriceMult(p: Player, rep: number): number {
	const merc = p.skills?.mercantile ?? 10;
	const st = p.traits?.includes('silverTongue') ? 0.1 : 0;
	return Math.min(0.85, 0.38 + merc * 0.004 + rep * 0.002 + st);
}

/** a shop never pays near what it charges, however good the haggler, or goods could be sold straight back for gain */
export const shopSell = (sell: number, buy: number) => Math.min(0.9, sell, buy * 0.85);

export function updateBankDay(soc: SocietyState, day: number): string[] {
	const msgs: string[] = [];
	const b = soc.bank;
	if (day > b.lastInterestDay) {
		const days = day - b.lastInterestDay;
		b.lastInterestDay = day;
		if (b.balance > 0) {
			const gain = Math.floor(b.balance * 0.005 * days);
			if (gain > 0) {
				b.balance += gain;
				msgs.push(`Bank interest earned: +${gain}g.`);
			}
		}
		if (b.loan > 0 && day > b.loanDueDay) {
			const penalty = Math.round(b.loan * 0.15);
			soc.bounty += penalty;
			b.loanDueDay = day + 7;
			msgs.push(`Loan overdue! The bank added ${penalty}g to your bounty.`);
		}
	}
	return msgs;
}

export const HOUSE_COST = 650;
export const HORSE_COST = 260;
export const WAGON_COST = 420;
export const SHIP_COST = 1200;
