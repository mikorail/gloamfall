// Where townsfolk mean to be at each hour, and how they walk there.
import { hash } from './rng';

export type Errand = 'work' | 'market' | 'inn' | 'home';

/** the part of the day an hour falls in; everyone runs a little early or late */
export function errandAt(hour: number, id: string): Errand {
	const h = hour - (((hash(id, 'late') % 9) - 4) / 10);
	if (h >= 7 && h < 12) return 'work';
	if (h >= 12 && h < 14) return 'market';
	if (h >= 14 && h < 18) return 'work';
	if (h >= 18 && h < 22) return 'inn';
	return 'home';
}

const WORKPLACES = ['smith', 'alch', 'guild', 'mages', 'temple', 'bank', 'library'];

/** which door someone works behind, among those the town has */
export function workplace(id: string, doors: Record<string, unknown>): string | null {
	const open = WORKPLACES.filter((k) => doors[k]);
	return open.length ? open[hash(id, 'work') % open.length] : null;
}

/** shortest walk over open tiles, as tile centres from the next step to the goal; empty when there is no way */
export function findPath(w: number, h: number, passable: (i: number, from: number) => boolean, from: number, to: number, limit = 6000): [number, number][] {
	if (from === to) return [];
	const came = new Int32Array(w * h).fill(-1);
	came[from] = from;
	const queue = [from];
	for (let head = 0; head < queue.length && head < limit; head++) {
		const at = queue[head];
		const x = at % w;
		const steps = [x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w];
		for (const next of steps) {
			if (next < 0 || next >= w * h || came[next] >= 0 || !passable(next, at)) continue;
			came[next] = at;
			if (next === to) {
				const path: [number, number][] = [];
				for (let i = to; i !== from; i = came[i]) path.push([(i % w) + 0.5, Math.floor(i / w) + 0.5]);
				return path.reverse();
			}
			queue.push(next);
		}
	}
	return [];
}
