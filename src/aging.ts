// The years: kept apart from the rest so that attribute maths can read them without loading the game.
export const START_AGE = 18;
let today = 1;
export const setToday = (day: number) => void (today = day);
export const ageOf = (day: number) => START_AGE + Math.floor((day - 1) / 360);

/** the body fails and the mind fills: a change to one attribute at this age */
export function agingMod(age: number, attr: 'str' | 'agi' | 'int' | 'end'): number {
	if (age < 40) return 0;
	if (attr === 'int') return Math.min(3, Math.floor((age - 30) / 10));
	return -Math.min(4, Math.floor((age - 32) / 8));
}

export const agingNow = (attr: 'str' | 'agi' | 'int' | 'end') => agingMod(ageOf(today), attr);
