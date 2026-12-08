// Tavern games: each people's game plays by one of three simple rule sets.
import { playCrownAndAnchor } from './lifesim';
import { hash } from './rng';

export type TableStyle = 'dice' | 'cards' | 'tiles';

export function styleOf(name: string, rule: string): TableStyle {
	const text = `${name} ${rule}`.toLowerCase();
	if (/dice|die\b|roll|knucklebone/.test(text)) return 'dice';
	if (/card|suit|deck/.test(text)) return 'cards';
	if (/tile|stone|board|piece|peg|domino/.test(text)) return 'tiles';
	return (['dice', 'cards', 'tiles'] as const)[hash(name) % 3];
}

export function playTable(style: TableStyle, wager: number, streetwise: number, roll = Math.random): { win: boolean; delta: number; rollText: string } {
	if (style === 'dice') return playCrownAndAnchor(wager, streetwise);
	const edge = Math.min(0.12, streetwise * 0.0015);
	const settle = (win: boolean, told: string) => ({ win, delta: win ? wager : -wager, rollText: `${told} ${win ? `You win +${wager}g!` : `You lose ${wager}g.`}` });
	if (style === 'cards') {
		const card = () => 1 + Math.floor(roll() * 13);
		const mine = card();
		const theirs = card();
		// a sharp eye settles a tie
		return settle(mine > theirs || (mine === theirs && roll() < 0.5 + edge), `You turn a ${mine}, they turn a ${theirs}.`);
	}
	const hand = () => [0, 0, 0, 0].reduce((sets) => sets + (roll() < 0.5 ? 1 : 0), 0);
	const mine = hand();
	const theirs = hand();
	return settle(mine > theirs || (mine === theirs && roll() < 0.45 + edge), `You complete ${mine} set${mine === 1 ? '' : 's'} to their ${theirs}.`);
}
