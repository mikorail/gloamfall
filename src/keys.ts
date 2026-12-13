// Rebinding: the game thinks in its default keys; this turns what was pressed into them.
const STORE = 'gloamfall.keys';

export const ACTIONS: [string, string][] = [
	['KeyW', 'Forward'], ['KeyS', 'Back'], ['KeyA', 'Left'], ['KeyD', 'Right'], ['Space', 'Jump / climb'], ['ShiftLeft', 'Run'], ['KeyC', 'Sneak'],
	['KeyE', 'Use'], ['KeyQ', 'Block'], ['KeyR', 'Shoot'], ['KeyF', 'Cast'], ['Digit1', 'Healing potion'], ['Digit2', 'Mana potion'],
	['KeyV', 'Cook'], ['KeyG', 'Forage'], ['KeyB', 'Tame'], ['KeyI', 'Inventory'], ['KeyJ', 'Journal'], ['KeyK', 'Spells'], ['KeyP', 'Party'],
	['KeyO', 'Province map'], ['KeyM', 'Local map'], ['KeyH', 'Hub'], ['Quote', 'Ventures'], ['Digit0', 'Photo'], ['Period', 'Ride beast'], ['Comma', 'Boat'], ['Semicolon', 'Claim land'],
	['Equal', 'Minimap closer'], ['Minus', 'Minimap wider'],
];

let binds: Record<string, string> | null = null;

/** default key to the key now doing its job, for those that have been changed */
export function bindings(): Record<string, string> {
	if (binds) return binds;
	try {
		binds = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, string>;
	} catch {
		binds = {};
	}
	return binds;
}

export const keyFor = (action: string) => bindings()[action] ?? action;

/** the default key a press stands for, or null when that key has been given up */
export function translate(pressed: string): string | null {
	const owner = ACTIONS.find(([action]) => keyFor(action) === pressed);
	if (owner) return owner[0];
	return ACTIONS.some(([action]) => action === pressed) ? null : pressed;
}

function store(next: Record<string, string>) {
	binds = next;
	showKeyHelp();
	try {
		localStorage.setItem(STORE, JSON.stringify(next));
	} catch {
		/* kept for this session only */
	}
}

/** gives an action a new key; whichever action held that key takes the old one */
export function rebind(action: string, key: string) {
	const old = keyFor(action);
	const other = ACTIONS.find(([a]) => a !== action && keyFor(a) === key)?.[0];
	const next = { ...bindings(), [action]: key };
	if (other) next[other] = old;
	for (const [a, k] of Object.entries(next)) if (a === k) delete next[a];
	store(next);
}

export const resetKeys = () => store({});

/** the help shown on screen, with every key as it is now bound */
export function keyHelpText(): string {
	const k = (code: string) => keyName(keyFor(code)).replace('Left Shift', 'Shift').replace('Semicolon', ';').replace('Comma', ',').replace('Period', '.').replace('Equal', '+').replace('Minus', '−');
	return [
		`${k('KeyW')}${k('KeyA')}${k('KeyS')}${k('KeyD')} move · ${k('Space')} jump/climb · ${k('ShiftLeft')} run · ${k('KeyC')} sneak`,
		`LMB drag-swing · ${k('KeyQ')} block · ${k('KeyR')} bow · ${k('KeyF')}/RMB spell · ${k('KeyE')} use`,
		`${k('Digit1')} heal · ${k('Digit2')} mana · ${k('KeyV')} cook · ${k('KeyG')} forage · ${k('KeyB')} tame · T beast`,
		`${k('KeyH')} hub/rifts · ${k('KeyP')} party · ${k('KeyK')} spells · ${k('KeyO')} province · ${k('KeyI')}/${k('KeyJ')}/${k('KeyM')}`,
		`${k('Digit8')} bomb · ${k('Digit9')} snare · ${k('Period')} ride · ${k('Comma')} boat · ${k('Semicolon')} claim land · ${k('Equal')} ${k('Minus')} minimap`,
		'keys: pause menu · / hide help · \\ speed meter',
	].join('<br>');
}

/** writes the help into the page */
export function showKeyHelp() {
	const el = typeof document !== 'undefined' ? document.getElementById('keys') : null;
	if (el) el.innerHTML = keyHelpText();
}
export const keyName = (code: string) => code.replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Left Shift');
