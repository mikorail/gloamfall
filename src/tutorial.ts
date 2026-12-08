// First steps: a short list of things worth trying in the first hour, each pointed to in turn and paid a little.
import { S } from './state';
import { ui } from './ui';

export interface Step {
	id: string;
	title: string;
	/** where to go and which key to press */
	hint: string;
	pay: number;
}

export const STEPS: Step[] = [
	{ id: 'talk', title: 'Speak with someone', hint: 'Walk up to anyone in town and press E.', pay: 10 },
	{ id: 'board', title: 'Read the notice board', hint: 'The board hangs in the inn. Enter the inn and choose Notice board.', pay: 10 },
	{ id: 'job', title: 'Take a job', hint: 'Pick any notice on the board and accept it.', pay: 20 },
	{ id: 'wild', title: 'Step out into the wilds', hint: 'Walk through a town gate into the open country.', pay: 15 },
	{ id: 'beast', title: 'Approach an animal', hint: 'Creep up on a grazing animal in the wild (C to sneak) and press E.', pay: 20 },
	{ id: 'delve', title: 'Enter a dungeon', hint: 'Follow a job or the map (O) to a dungeon entrance and press E.', pay: 25 },
	{ id: 'boat', title: 'Take to the water', hint: 'Buy a rowing boat at the bank, face water in the wild and press ,.', pay: 25 },
];

const done = (id: string) => !!S.tutorial?.includes(id);
export const nextStep = () => STEPS.find((s) => !done(s.id)) ?? null;
export const stepsDone = () => STEPS.filter((s) => done(s.id)).length;

/** records a first step taken, pays for it, and points to the next one */
export function stepTaken(id: string) {
	const step = STEPS.find((s) => s.id === id);
	if (!step || done(id) || !S.tutorial) return;
	S.tutorial.push(id);
	S.player.gold += step.pay;
	ui.log(`First steps: ${step.title} (+${step.pay}g).`, 'gold');
	const next = nextStep();
	ui.log(next ? `Next: ${next.title}. ${next.hint}` : 'First steps complete. The world is yours.', 'info');
}
