// Weather: what falls, how thick the haze closes in, and how often lightning strikes. Chosen by climate and
// season, then coloured by the world: blood rain under a blood moon, acid rain and smog in smoky genres,
// spores in fungal country, falling stars over crystal fields.
import type { Season } from './culture';
import type { GenreId } from './limbs';
import { hash } from './rng';
import type { Climate } from './types';

export type WeatherKind =
	| 'clear'
	| 'overcast'
	| 'mist'
	| 'fog'
	| 'rain'
	| 'storm'
	| 'acidrain'
	| 'bloodrain'
	| 'hail'
	| 'snow'
	| 'blizzard'
	| 'dust'
	| 'sandstorm'
	| 'heatwave'
	| 'ashfall'
	| 'firestorm'
	| 'spores'
	| 'starfall'
	| 'smog';

/** how a fall of something looks: streaks are drawn as lines, the rest as square specks */
export type Fall = 'none' | 'streak' | 'flake' | 'grain' | 'shard' | 'ember' | 'mote';

export interface WeatherLook {
	fall: Fall;
	/** colour of what falls */
	color: number;
	/** 0–1 share of the specks in use */
	count: number;
	/** metres per second */
	vel: [number, number, number];
	/** streak length in seconds of travel */
	len: number;
	/** speck size in metres */
	size: number;
	/** side-to-side wander in metres */
	sway: number;
	/** glows by itself, even at night */
	glow: boolean;
	/** haze start and end as a share of the clear-day distances */
	near: number;
	far: number;
	/** haze colour and how much it replaces the sky's own */
	fog: number;
	mix: number;
	/** how much of the sky dome the haze hides */
	veil: number;
	/** lightning strikes a minute */
	flash: number;
	/** a wash over the screen, or '' */
	tint: string;
	/** heat shimmer at the foot of the screen */
	shimmer: boolean;
	/** cloud cover for the sky */
	cover: number;
}

export interface WeatherInfo {
	kind: WeatherKind;
	label: string;
	shelter: boolean; // townsfolk head indoors
	fogMult: number;
	speedMult: number;
	look: WeatherLook;
}

const L = (o: Partial<WeatherLook>): WeatherLook => ({
	fall: 'none',
	color: 0xffffff,
	count: 0,
	vel: [0, -1, 0],
	len: 0.04,
	size: 0.05,
	sway: 0,
	glow: false,
	near: 1,
	far: 1,
	fog: 0x9098a0,
	mix: 0,
	veil: 0,
	flash: 0,
	tint: '',
	shimmer: false,
	cover: 0.32,
	...o,
});

const W = (kind: WeatherKind, label: string, shelter: boolean, speedMult: number, look: Partial<WeatherLook>): WeatherInfo => {
	const l = L(look);
	return { kind, label, shelter, speedMult, fogMult: 1 / Math.max(0.15, l.far), look: l };
};

export const WEATHER: Record<WeatherKind, WeatherInfo> = {
	clear: W('clear', 'Clear', false, 1, {}),
	overcast: W('overcast', 'Overcast', false, 1, { far: 0.85, fog: 0x8c949c, mix: 0.15, cover: 0.85 }),
	mist: W('mist', 'Mist', false, 1, { near: 0.25, far: 0.55, fog: 0xc4c8cc, mix: 0.5, veil: 0.35, cover: 0.6 }),
	// the old console kind: the world ends twenty paces out in grey
	fog: W('fog', 'Thick Fog', false, 0.96, { fall: 'mote', color: 0xd8dcd8, count: 0.12, vel: [0.25, -0.05, 0.1], sway: 0.6, size: 0.03, near: 0.02, far: 0.2, fog: 0xa4a8a6, mix: 0.88, veil: 0.94, cover: 0.7 }),
	rain: W('rain', 'Rain', false, 0.95, { fall: 'streak', color: 0xa8c4e8, count: 0.55, vel: [-1.5, -18, 0.5], len: 0.045, near: 0.6, far: 0.6, fog: 0x8090a0, mix: 0.35, veil: 0.35, cover: 0.9 }),
	storm: W('storm', 'Thunderstorm', true, 0.9, { fall: 'streak', color: 0xb4d0ff, count: 1, vel: [-5, -24, 2], len: 0.04, near: 0.4, far: 0.45, fog: 0x50586a, mix: 0.5, veil: 0.6, flash: 4, cover: 1 }),
	acidrain: W('acidrain', 'Acid Rain', true, 0.93, { fall: 'streak', color: 0xc0f060, count: 0.7, vel: [-2, -17, 1], len: 0.05, near: 0.5, far: 0.55, fog: 0x8c9a50, mix: 0.45, veil: 0.5, flash: 1, tint: 'rgba(150,200,40,0.08)', cover: 0.95 }),
	bloodrain: W('bloodrain', 'Blood Rain', true, 0.93, { fall: 'streak', color: 0xc01818, count: 0.65, vel: [-1, -16, 0.5], len: 0.05, near: 0.5, far: 0.55, fog: 0x6a2020, mix: 0.5, veil: 0.55, flash: 0.6, tint: 'rgba(140,0,0,0.10)', cover: 0.95 }),
	hail: W('hail', 'Hail', true, 0.88, { fall: 'shard', color: 0xe8f0ff, count: 0.7, vel: [-1, -26, 0.5], size: 0.06, near: 0.6, far: 0.7, fog: 0x9098a8, mix: 0.3, veil: 0.3, flash: 0.5, cover: 1 }),
	snow: W('snow', 'Snow', false, 0.92, { fall: 'flake', color: 0xf4f8ff, count: 0.6, vel: [0.4, -1.6, 0.2], sway: 0.8, size: 0.06, near: 0.5, far: 0.6, fog: 0xd0d8e0, mix: 0.4, veil: 0.4, cover: 0.85 }),
	blizzard: W('blizzard', 'Blizzard', true, 0.82, { fall: 'flake', color: 0xf4f8ff, count: 1, vel: [9, -3, 3], sway: 1.5, size: 0.06, near: 0.05, far: 0.22, fog: 0xdce4ec, mix: 0.85, veil: 0.9, cover: 1 }),
	dust: W('dust', 'Dust Haze', false, 0.97, { fall: 'grain', color: 0xc8a878, count: 0.45, vel: [4, -0.3, 1], sway: 0.6, size: 0.045, near: 0.4, far: 0.6, fog: 0xc0a478, mix: 0.4, veil: 0.4, cover: 0.4 }),
	sandstorm: W('sandstorm', 'Sandstorm', true, 0.85, { fall: 'grain', color: 0xd0a060, count: 1, vel: [16, -1, 4], sway: 0.8, size: 0.06, near: 0.03, far: 0.2, fog: 0xc89858, mix: 0.9, veil: 0.92, tint: 'rgba(200,140,60,0.12)', cover: 0.55 }),
	heatwave: W('heatwave', 'Scorching Heat', false, 0.94, { fall: 'mote', color: 0xfff0c0, count: 0.06, vel: [0.2, 0.4, 0.1], sway: 0.5, size: 0.02, far: 0.8, fog: 0xf0d8a8, mix: 0.3, veil: 0.25, tint: 'rgba(255,140,40,0.07)', shimmer: true, cover: 0.08 }),
	ashfall: W('ashfall', 'Ashfall', true, 0.92, { fall: 'flake', color: 0x9a9088, count: 0.6, vel: [0.6, -1.1, 0.2], sway: 0.6, size: 0.05, near: 0.4, far: 0.5, fog: 0x807468, mix: 0.55, veil: 0.6, cover: 0.7 }),
	firestorm: W('firestorm', 'Firestorm', true, 0.88, { fall: 'ember', color: 0xff7a20, count: 0.9, vel: [2, 3.2, 1], sway: 1.2, size: 0.05, glow: true, near: 0.2, far: 0.4, fog: 0x8a3010, mix: 0.6, veil: 0.7, flash: 1, tint: 'rgba(255,80,0,0.10)', shimmer: true, cover: 0.9 }),
	spores: W('spores', 'Spore Drift', false, 0.96, { fall: 'mote', color: 0xc8f080, count: 0.5, vel: [0.3, 0.25, 0.1], sway: 1, size: 0.05, glow: true, near: 0.4, far: 0.55, fog: 0x7a8c60, mix: 0.45, veil: 0.45, cover: 0.6 }),
	starfall: W('starfall', 'Starfall', false, 1, { fall: 'streak', color: 0xa8c8ff, count: 0.12, vel: [-3, -9, 1.5], len: 0.14, glow: true, cover: 0.2 }),
	smog: W('smog', 'Smog', false, 0.97, { fall: 'grain', color: 0x403828, count: 0.3, vel: [0.8, -0.2, 0.3], sway: 0.4, size: 0.03, near: 0.1, far: 0.35, fog: 0x8a8060, mix: 0.7, veil: 0.75, tint: 'rgba(120,110,40,0.06)', cover: 0.85 }),
};

/** what else colours the weather besides the climate */
export interface WeatherPlace {
	genre?: GenreId;
	phase?: string;
	look?: string;
	/** troubles at work across the world */
	forces?: string[];
	city?: boolean;
}

const SMOKY = new Set<GenreId | undefined>(['steampunk', 'dieselpunk', 'cyberpunk', 'wasteland']);

function byClimate(r: number, climate: Climate, season: Season, hour: number): WeatherKind {
	const day = hour >= 10 && hour < 17;
	const dawn = hour >= 4 && hour < 10;
	if (climate === 'desert') {
		if (r < 0.5) return 'clear';
		if (r < 0.66) return day ? 'heatwave' : 'clear';
		if (r < 0.74) return 'overcast';
		if (r < 0.88) return 'dust';
		return 'sandstorm';
	}
	if (climate === 'frost' || (season === 'Winter' && climate !== 'ash')) {
		if (r < 0.3) return 'clear';
		if (r < 0.58) return 'snow';
		if (r < 0.72) return 'overcast';
		if (r < 0.8) return 'fog';
		if (r < 0.84) return 'hail';
		return 'blizzard';
	}
	if (climate === 'ash') {
		if (r < 0.3) return 'clear';
		if (r < 0.5) return 'overcast';
		if (r < 0.7) return 'ashfall';
		if (r < 0.8) return day ? 'heatwave' : 'ashfall';
		if (r < 0.9) return 'firestorm';
		return 'storm';
	}
	if (climate === 'mire') {
		if (r < 0.2) return 'clear';
		if (r < 0.45) return 'fog';
		if (r < 0.55) return 'mist';
		if (r < 0.82) return 'rain';
		return 'storm';
	}
	if (climate === 'moor') {
		if (r < 0.3) return 'clear';
		if (r < 0.45) return 'mist';
		if (r < 0.6) return 'fog';
		if (r < 0.72) return 'overcast';
		if (r < 0.92) return 'rain';
		return 'storm';
	}
	if (climate === 'highland') {
		if (r < 0.4) return 'clear';
		if (r < 0.55) return 'overcast';
		if (r < 0.65) return 'mist';
		if (r < 0.82) return 'rain';
		if (r < 0.88) return 'hail';
		if (r < 0.95) return 'storm';
		return season === 'Summer' ? 'rain' : 'snow';
	}
	if (r < 0.42) return 'clear';
	if (r < 0.6) return 'overcast';
	if (r < 0.66) return dawn ? 'mist' : 'overcast';
	if (r < 0.82) return 'rain';
	if (r < 0.88) return 'fog';
	if (r < 0.95) return 'storm';
	if (r < 0.98 && season === 'Summer' && day) return 'heatwave';
	return 'hail';
}

/** the world's own colour on top of the climate's weather */
function flavour(kind: WeatherKind, r: number, place: WeatherPlace, hour: number): WeatherKind {
	const night = hour < 5 || hour >= 20;
	const wet = kind === 'rain' || kind === 'storm';
	const haze = kind === 'fog' || kind === 'mist';
	if (wet && place.phase === 'bloodMoon') return 'bloodrain';
	// a world choking on its own works, or still glowing from its wars
	if (place.forces?.includes('smog') && place.city && !wet && r < 0.35) return 'smog';
	if (place.forces?.includes('fallout') && kind === 'clear' && r < 0.2) return 'dust';
	if (SMOKY.has(place.genre)) {
		if (wet && kind === 'rain' && r < 0.5) return 'acidrain';
		if (haze && r < 0.6) return 'smog';
		if (place.genre === 'wasteland' && kind === 'clear' && r < 0.15) return 'dust';
	}
	if (place.genre === 'biopunk' && kind === 'rain' && r < 0.3) return 'acidrain';
	if ((place.look === 'fungal' || place.genre === 'biopunk') && haze && r < 0.7) return 'spores';
	if (place.genre === 'twilight' && kind === 'overcast' && r < 0.4) return 'ashfall';
	if ((place.genre === 'cosmic' || place.look === 'crystal') && kind === 'clear' && night && r < 0.35) return 'starfall';
	return kind;
}

/** weather that eats at the lungs or skin of anyone left out in it */
export const foul = (kind: WeatherKind, forces?: string[]) => kind === 'smog' || kind === 'acidrain' || (kind === 'dust' && !!forces?.includes('fallout'));

export function weatherAt(seed: number, day: number, clock: number, climate: Climate, season: Season, place: WeatherPlace = {}): WeatherInfo {
	const bucket = Math.floor(clock / 240); // changes every 4 game-hours
	const r = (hash(seed, 'wx', day, bucket, climate) & 0xffff) / 65536;
	const r2 = (hash(seed, 'wx2', day, bucket) & 0xffff) / 65536;
	const hour = (clock / 60) % 24;
	return WEATHER[flavour(byClimate(r, climate, season, hour), r2, place, hour)];
}

/** Screen wash for what the 3D view can't show: tinted air and heat shimmer. Lightning and what falls are 3D. */
export function drawWeatherOverlay(c: HTMLCanvasElement, look: WeatherLook | null, t: number, outdoors: boolean) {
	const g = c.getContext('2d');
	if (!g) return;
	g.clearRect(0, 0, c.width, c.height);
	if (!outdoors || !look) return;
	const W = c.width;
	const H = c.height;
	if (look.tint) {
		g.fillStyle = look.tint;
		g.fillRect(0, 0, W, H);
	}
	if (look.shimmer) {
		// rising bands of warm air over the lower screen
		const grad = g.createLinearGradient(0, H * 0.45, 0, H);
		grad.addColorStop(0, 'rgba(255,170,80,0)');
		grad.addColorStop(1, 'rgba(255,150,60,0.12)');
		g.fillStyle = grad;
		g.fillRect(0, H * 0.45, W, H * 0.55);
		g.fillStyle = 'rgba(255,220,170,0.05)';
		for (let i = 0; i < 14; i++) {
			const y = H * 0.5 + ((i * 37 - t * 22) % (H * 0.5) + H * 0.5) % (H * 0.5);
			const off = Math.sin(t * 3 + i) * 12;
			g.fillRect(off, y, W, 2 + (i % 3));
		}
	}
}
