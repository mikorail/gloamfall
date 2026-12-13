import type { Surface } from './feel';
// Procedural WebAudio sfx, dungeon ambience, and generative music. No assets.
const KEY = 'gloamfall.prefs';
export const prefs = {
	vol: 0.6,
	musicVol: 0.35,
	bright: 1,
	fov: 72,
	sens: 1,
	invertY: false,
	reducedMotion: false,
	largeText: false,
	highContrast: false,
	quality: 'high' as 'low' | 'medium' | 'high',
	/** one coarse, retro grain over all art and the 3D view */
	pixelArt: true,
	/** modelled hands and weapon instead of the flat picture */
	hands3d: true,
};
try {
	Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch {
	/* ignore */
}
export function savePrefs() {
	try {
		localStorage.setItem(KEY, JSON.stringify(prefs));
	} catch {
		/* ignore */
	}
}

let ctx: AudioContext | null = null;
let master: GainNode;
let musicGain: GainNode;
let noiseBuf: AudioBuffer;
let drone: { stop: () => void } | null = null;
let musicTimer: number | null = null;
let musicMode: 'none' | 'town' | 'dungeon' | 'title' = 'none';
let musicGenre: 'fantasy' | 'cyber' | 'steam' | 'waste' | 'solar' | 'bio' | 'cosmic' = 'fantasy';
let musicStep = 0;

/** a people's own music: the notes of their scale and the voices of their instruments */
interface Tune {
	notes: number[];
	voices: { type: OscillatorType; dur: number; gain: number; octave: number }[];
	drum: boolean;
}
let tune: Tune | null = null;

const VOICES: [RegExp, Tune['voices'][number]][] = [
	[/flute|pipe|whistle|ocarina|shakuhachi/i, { type: 'sine', dur: 0.8, gain: 0.09, octave: 2 }],
	[/bell|chime|gong|metallophone|glass/i, { type: 'sine', dur: 1.6, gain: 0.05, octave: 4 }],
	[/horn|trumpet|brass|reed|oboe|bagpipe|accordion|organ/i, { type: 'sawtooth', dur: 0.6, gain: 0.04, octave: 1 }],
	[/synth|wire|theremin|electric/i, { type: 'square', dur: 0.4, gain: 0.03, octave: 2 }],
	[/./, { type: 'triangle', dur: 0.5, gain: 0.09, octave: 1 }],
];

/** semitones above the root */
const scaleSteps = (words: string) => (/five|pentaton/i.test(words) ? [0, 2, 4, 7, 9] : /half|minor|sad|mourn/i.test(words) ? [0, 2, 3, 5, 7, 8, 10] : /quarter|bent|between/i.test(words) ? [0, 1.5, 3, 5, 7, 8.5, 10] : [0, 2, 4, 5, 7, 9, 11]);

export function setTownTune(music: { instruments: string[]; scale: string } | null) {
	if (!music) {
		tune = null;
		return;
	}
	const drum = /drum|tabla|timpani|clapper/i.test(music.instruments.join(' '));
	const voices = music.instruments.filter((i) => !/drum|tabla|timpani|clapper/i.test(i)).slice(0, 3).map((i) => VOICES.find(([re]) => re.test(i))![1]);
	tune = { notes: scaleSteps(music.scale).map((s) => 220 * 2 ** (s / 12)), voices: voices.length ? voices : [VOICES[VOICES.length - 1][1]], drum };
}

export function setMusicGenre(style: typeof musicGenre) {
	musicGenre = style;
}

function init() {
	if (ctx) {
		if (ctx.state === 'suspended') void ctx.resume();
		return;
	}
	try {
		ctx = new AudioContext();
	} catch {
		return;
	}
	master = ctx.createGain();
	master.gain.value = prefs.vol;
	master.connect(ctx.destination);
	musicGain = ctx.createGain();
	musicGain.gain.value = prefs.musicVol;
	musicGain.connect(master);
	noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
	const d = noiseBuf.getChannelData(0);
	for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
	if (musicMode !== 'none') startMusicLoop();
}

function tone(f: number, dur: number, type: OscillatorType, gain: number, slideTo?: number, delay = 0, dest?: AudioNode) {
	if (!ctx) return;
	const t = ctx.currentTime + delay;
	const o = ctx.createOscillator();
	const g = ctx.createGain();
	o.type = type;
	o.frequency.setValueAtTime(f, t);
	if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
	g.gain.setValueAtTime(gain, t);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	o.connect(g).connect(dest ?? master);
	o.start(t);
	o.stop(t + dur + 0.02);
}

function noise(dur: number, gain: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', sweepTo?: number, delay = 0) {
	if (!ctx) return;
	const t = ctx.currentTime + delay;
	const s = ctx.createBufferSource();
	s.buffer = noiseBuf;
	const f = ctx.createBiquadFilter();
	f.type = type;
	f.frequency.setValueAtTime(freq, t);
	if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
	f.Q.value = q;
	const g = ctx.createGain();
	g.gain.setValueAtTime(gain, t);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	s.connect(f).connect(g).connect(master);
	s.start(t);
	s.stop(t + dur + 0.02);
}

// Dorian medieval scale (D) and Phrygian dark scale (C) for procedural music
const TOWN_NOTES = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33];
const TOWN_BASS = [146.83, 130.81, 110.0, 146.83];
const DUNG_NOTES = [130.81, 138.59, 155.56, 174.61, 196.0, 207.65, 233.08, 261.63];

function tickMusic() {
	if (!ctx || musicMode === 'none' || prefs.musicVol <= 0.01) return;
	const s = musicStep++;
	if (musicMode === 'town' || musicMode === 'title') {
		const bar = Math.floor(s / 8) % 4;
		if (musicMode === 'town' && tune) {
			const t = tune;
			// the instruments take turns by the phrase, over a held root
			const v = t.voices[Math.floor(s / 16) % t.voices.length];
			if (s % 8 === 0) tone((t.notes[0] / 2) * (bar === 2 ? t.notes[3] / t.notes[0] : 1), 1.8, 'triangle', 0.09, undefined, 0, musicGain);
			if (t.drum && s % 4 === 2) tone(90, 0.12, 'sine', 0.12, 55, 0, musicGain);
			if (s % 2 === 0 || s % 7 === 3) tone(t.notes[[0, 2, 4, 3, 2, 1, 4, 2][(s + bar * 3) % 8] % t.notes.length] * v.octave, v.dur, v.type, v.gain, undefined, 0, musicGain);
			return;
		}
		if (musicGenre === 'cyber') {
			// Synthwave arpeggio + bassline
			if (s % 2 === 0) tone(TOWN_BASS[bar] * 0.75, 0.35, 'sawtooth', 0.08, undefined, 0, musicGain);
			const f = TOWN_NOTES[(s * 2) % TOWN_NOTES.length] * 1.5;
			tone(f, 0.22, 'square', 0.04, undefined, 0, musicGain);
			return;
		}
		if (musicGenre === 'steam') {
			// Brass/organ chord pulse
			if (s % 4 === 0) tone(TOWN_BASS[bar], 1.2, 'sawtooth', 0.09, undefined, 0, musicGain);
			if (s % 2 === 0) tone(TOWN_NOTES[s % TOWN_NOTES.length], 0.45, 'sawtooth', 0.05, undefined, 0, musicGain);
			return;
		}
		if (musicGenre === 'waste') {
			// Desolate drone
			if (s % 8 === 0) tone(98, 3.2, 'sine', 0.12, 94, 0, musicGain);
			if (s % 11 === 5) tone(220, 0.9, 'triangle', 0.04, 212, 0, musicGain);
			return;
		}
		if (musicGenre === 'solar') {
			// Bright acoustic/marimba
			if (s % 2 === 0) tone(TOWN_NOTES[(s * 3) % TOWN_NOTES.length] * 1.25, 0.28, 'sine', 0.08, undefined, 0, musicGain);
			return;
		}
		if (musicGenre === 'cosmic' || musicGenre === 'bio') {
			// Eerie glass-bell ambience
			if (s % 5 === 0) tone(523.25 + ((s * 73) % 340), 1.6, 'sine', 0.05, undefined, 0, musicGain);
			if (s % 8 === 0) tone(110, 2.4, 'triangle', 0.07, 106, 0, musicGain);
			return;
		}
		if (s % 4 === 0) tone(TOWN_BASS[bar], 1.5, 'triangle', 0.14, undefined, 0, musicGain);
		const pat = [0, 2, 4, 3, 2, 1, 4, 5, 4, 2, 3, 1, 0, 4, 2, 0];
		const idx = pat[s % pat.length];
		if (s % 2 === 0 || (s % 7 === 3)) {
			const f = TOWN_NOTES[(idx + (bar === 2 ? 1 : 0)) % TOWN_NOTES.length];
			tone(f, 0.7, 'triangle', 0.09, undefined, 0, musicGain);
			tone(f * 2, 0.35, 'sine', 0.03, undefined, 0.02, musicGain);
		}
	} else if (musicMode === 'dungeon') {
		if (s % 6 === 0) {
			const f = DUNG_NOTES[(s / 6) % DUNG_NOTES.length | 0];
			tone(f, 2.2, 'sine', 0.1, f * 0.99, 0, musicGain);
		}
		if (s % 9 === 4) {
			const f = DUNG_NOTES[(s * 3) % DUNG_NOTES.length] * 2;
			tone(f, 1.1, 'triangle', 0.045, undefined, 0, musicGain);
		}
	}
}

function startMusicLoop() {
	if (musicTimer != null) clearInterval(musicTimer);
	if (musicMode === 'none') {
		musicTimer = null;
		return;
	}
	const ms = musicMode === 'dungeon' ? 700 : 480;
	musicTimer = window.setInterval(tickMusic, ms);
}

/** a long breath of filtered noise that rises and falls: wind, surf, rain, crowds */
function swell(dur: number, gain: number, freq: number, type: BiquadFilterType = 'lowpass', sweepTo?: number, q = 0.7, delay = 0) {
	if (!ctx) return;
	const t = ctx.currentTime + delay;
	const s = ctx.createBufferSource();
	s.buffer = noiseBuf;
	s.loop = true;
	const f = ctx.createBiquadFilter();
	f.type = type;
	f.Q.value = q;
	f.frequency.setValueAtTime(freq, t);
	if (sweepTo) f.frequency.linearRampToValueAtTime(sweepTo, t + dur);
	const g = ctx.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.linearRampToValueAtTime(gain, t + dur * 0.45);
	g.gain.linearRampToValueAtTime(0.0001, t + dur);
	s.connect(f).connect(g).connect(master);
	s.start(t);
	s.stop(t + dur + 0.05);
}

export interface Scape {
	place: 'town' | 'wild' | 'deep' | 'sea' | 'sky' | 'indoors';
	look?: string;
	night: boolean;
	weather: string;
	train: boolean;
	cart: boolean;
}

const between = (a: number, b: number) => a + Math.random() * (b - a);
const GREEN = new Set(['meadow', 'forest', 'jungle', 'taiga', 'savanna', 'highland']);
/** seconds until each kind of background sound is next due */
const due: Record<string, number> = {};

function every(name: string, dt: number, min: number, max: number, play: () => void) {
	due[name] = (due[name] ?? between(0.5, max)) - dt;
	if (due[name] > 0) return;
	due[name] = between(min, max);
	play();
}

function playScape(s: Scape, dt: number) {
	const open = s.place === 'town' || s.place === 'wild' || s.place === 'sky';
	if (open) {
		const harsh = s.place === 'sky' || /storm|blizzard|sandstorm|hail/.test(s.weather);
		every('wind', dt, harsh ? 1.6 : 6, harsh ? 3.5 : 14, () => swell(between(3, 6), harsh ? 0.14 : 0.05, between(220, 500), 'lowpass', between(180, 700)));
		if (/rain/.test(s.weather) || s.weather === 'storm') every('rain', dt, 0.7, 0.9, () => swell(1.3, s.weather === 'storm' ? 0.1 : 0.07, 2600, 'highpass'));
		if (s.weather === 'hail') every('hail', dt, 0.05, 0.12, () => noise(0.03, between(0.03, 0.07), between(2500, 4200), 4));
		if (s.weather === 'firestorm') {
			every('roar', dt, 1.2, 2.2, () => swell(between(2, 3), 0.12, 300, 'lowpass', 140));
			every('crackle', dt, 0.08, 0.3, () => noise(0.02, between(0.03, 0.08), between(1500, 3500), 2));
		}
		if (s.weather === 'sandstorm' || s.weather === 'dust') every('hiss', dt, 0.9, 1.4, () => swell(1.6, s.weather === 'dust' ? 0.03 : 0.08, 1800, 'bandpass', 1200, 0.9));
	}
	const fair = open && !/rain|storm|blizzard|snow|sandstorm|hail|ash|smog/.test(s.weather);
	if (fair && !s.night && (s.place === 'town' || GREEN.has(s.look ?? ''))) {
		every('bird', dt, 2.5, 9, () => {
			const base = between(1700, 3400);
			for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) tone(base * between(0.9, 1.15), between(0.05, 0.12), 'sine', 0.035, base * between(1.1, 1.5), i * 0.11);
		});
	}
	if (fair && s.night && s.look !== 'frost' && s.look !== 'ash') every('cricket', dt, 0.8, 2.6, () => {
		for (let i = 0; i < 4; i++) tone(4300 + between(-80, 80), 0.035, 'triangle', 0.018, undefined, i * 0.06);
	});
	if (s.place === 'wild') {
		if (s.look === 'mire') every('frog', dt, 1.5, 5, () => tone(between(150, 260), 0.14, 'square', 0.04, 90));
		if (s.night && /moor|frost|taiga|forest|highland/.test(s.look ?? '')) every('howl', dt, 25, 70, () => {
			tone(320, 1.1, 'sine', 0.06, 520);
			tone(520, 1.4, 'sine', 0.05, 300, 1.05);
		});
		if (s.look === 'ash') every('rumble', dt, 7, 18, () => swell(3, 0.2, 110, 'lowpass', 60));
		if (s.look === 'jungle') every('call', dt, 5, 13, () => {
			for (let i = 0; i < 3; i++) tone(between(600, 900), 0.18, 'triangle', 0.045, between(1000, 1500), i * 0.24);
		});
		if (s.look === 'crystal') every('chime', dt, 3, 9, () => tone(between(1200, 2600), 1.4, 'sine', 0.035));
	}
	if (s.place === 'town' && !s.night) {
		every('murmur', dt, 1.8, 4.5, () => swell(between(1.4, 2.8), 0.035, between(320, 620), 'bandpass', between(300, 700), 1.6));
		every('smithy', dt, 9, 22, () => {
			for (let i = 0; i < 3; i++) tone(1250, 0.1, 'triangle', 0.05, 1180, i * 0.42);
		});
	}
	if (s.place === 'town' && s.night) every('bell', dt, 40, 90, () => tone(392, 2.4, 'sine', 0.07));
	if (s.place === 'deep') {
		every('cavedrip', dt, 2, 7, () => tone(between(1300, 2300), 0.14, 'sine', 0.05, between(500, 800)));
		every('deepwind', dt, 8, 18, () => swell(between(3, 6), 0.06, 140, 'lowpass', 90));
	}
	if (s.place === 'sea') {
		every('surge', dt, 2.5, 6, () => swell(between(2.5, 5), 0.11, between(180, 420), 'lowpass', between(120, 380)));
		every('bubble', dt, 0.8, 3.5, () => {
			for (let i = 0, n = 2 + Math.floor(Math.random() * 5); i < n; i++) tone(between(350, 700), 0.07, 'sine', 0.04, between(900, 1500), i * 0.08);
		});
		every('whale', dt, 30, 70, () => tone(180, 3, 'sine', 0.07, 95));
	}
	if (s.place === 'indoors') every('hearth', dt, 0.25, 0.9, () => noise(0.04, between(0.02, 0.06), between(900, 2400), 3));
	if (s.train) {
		every('chuff', dt, 0.32, 0.36, () => noise(0.16, 0.12, 380, 0.8, 'lowpass'));
		every('whistle', dt, 11, 17, () => {
			tone(660, 1.1, 'square', 0.05);
			tone(830, 1.1, 'square', 0.04);
		});
	}
	if (s.cart) every('creak', dt, 0.7, 1.8, () => tone(between(180, 260), 0.16, 'sawtooth', 0.025, between(110, 170)));
}

const sfx: Record<string, () => void> = {
	harvest: () => {
		noise(0.14, 0.25, 2200, 2);
		tone(740, 0.1, 'triangle', 0.14, 990, 0.08);
	},
	bell: () => {
		tone(523, 1.8, 'sine', 0.16);
		tone(784, 1.4, 'sine', 0.08, undefined, 0.02);
	},
	splash: () => {
		noise(0.4, 0.4, 1400, 0.6, 'lowpass', 300);
		tone(420, 0.2, 'sine', 0.1, 180, 0.05);
	},
	mine: () => {
		for (let i = 0; i < 3; i++) {
			tone(900, 0.08, 'square', 0.09, 600, i * 0.22);
			noise(0.07, 0.25, 1800, 1, 'bandpass', undefined, i * 0.22);
		}
	},
	rummage: () => {
		for (let i = 0; i < 4; i++) noise(0.09, 0.2, 500 + i * 220, 1.4, 'bandpass', undefined, i * 0.11);
	},
	fire: () => {
		noise(0.5, 0.3, 700, 0.7, 'lowpass', 2200);
		for (let i = 0; i < 5; i++) noise(0.03, 0.2, 2400, 4, 'bandpass', undefined, i * 0.08);
	},
	growl: () => {
		tone(95, 0.7, 'sawtooth', 0.25, 55);
		noise(0.6, 0.2, 260, 1, 'lowpass');
	},
	swing: () => noise(0.18, 0.35, 600, 0.8, 'bandpass', 2400),
	hit: () => {
		noise(0.12, 0.6, 900, 0.6, 'lowpass');
		tone(140, 0.12, 'square', 0.25, 60);
	},
	crit: () => {
		noise(0.2, 0.7, 1200, 0.6, 'lowpass');
		tone(220, 0.18, 'sawtooth', 0.3, 60);
		tone(880, 0.12, 'triangle', 0.2, 1320, 0.02);
	},
	miss: () => noise(0.1, 0.12, 1800, 1.2, 'highpass'),
	hurt: () => {
		tone(110, 0.25, 'sawtooth', 0.4, 50);
		noise(0.15, 0.5, 400, 0.5, 'lowpass');
	},
	cast: () => {
		noise(0.35, 0.3, 400, 2, 'bandpass', 3000);
		tone(300, 0.3, 'sine', 0.2, 900);
	},
	boom: () => {
		noise(0.55, 0.9, 900, 0.5, 'lowpass', 80);
		tone(90, 0.4, 'sine', 0.5, 30);
	},
	die: () => {
		tone(260, 0.4, 'sawtooth', 0.25, 50);
		noise(0.3, 0.3, 500, 1, 'lowpass', 120);
	},
	coin: () => {
		tone(1318, 0.08, 'square', 0.12);
		tone(1760, 0.14, 'square', 0.12, undefined, 0.07);
	},
	parry: () => {
		tone(980, 0.18, 'triangle', 0.28, 1420);
		noise(0.08, 0.35, 2600, 2, 'bandpass');
	},
	dodge: () => noise(0.14, 0.25, 900, 0.8, 'highpass', 300),
	gunshot: () => {
		noise(0.16, 0.75, 1100, 0.5, 'lowpass', 180);
		tone(180, 0.09, 'sawtooth', 0.3, 45);
	},
	blink: () => {
		tone(420, 0.2, 'sine', 0.22, 1180);
		noise(0.15, 0.22, 1600, 1.5, 'bandpass', 400);
	},
	grace: () => {
		tone(440, 0.6, 'sine', 0.16);
		tone(659.25, 0.7, 'sine', 0.12, undefined, 0.12);
		tone(880, 0.9, 'triangle', 0.1, undefined, 0.24);
	},
	chest: () => {
		noise(0.2, 0.3, 300, 1, 'lowpass');
		tone(520, 0.1, 'triangle', 0.15, undefined, 0.1);
		tone(780, 0.2, 'triangle', 0.15, undefined, 0.18);
	},
	door: () => {
		noise(0.45, 0.3, 200, 4, 'bandpass', 500);
		tone(70, 0.4, 'sawtooth', 0.12, 55);
	},
	lock: () => {
		tone(920, 0.05, 'square', 0.12);
		tone(640, 0.06, 'square', 0.1, undefined, 0.07);
	},
	secret: () => {
		tone(120, 0.5, 'sawtooth', 0.15, 70);
		tone(440, 0.25, 'triangle', 0.14, 660, 0.15);
	},
	trap: () => {
		noise(0.18, 0.6, 1600, 2, 'bandpass', 400);
		tone(180, 0.18, 'sawtooth', 0.35, 65);
	},
	stairs: () => {
		for (let i = 0; i < 5; i++) noise(0.06, 0.25, 500, 1, 'lowpass', undefined, i * 0.14);
	},
	drip: () => tone(1500 + Math.random() * 900, 0.12, 'sine', 0.05, 600),
	levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.2, undefined, i * 0.1)),
	skillup: () => {
		tone(587, 0.12, 'triangle', 0.13);
		tone(880, 0.18, 'triangle', 0.13, undefined, 0.09);
	},
	potion: () => {
		tone(300, 0.12, 'sine', 0.2, 500);
		tone(400, 0.12, 'sine', 0.2, 650, 0.12);
		tone(500, 0.12, 'sine', 0.2, 800, 0.24);
	},
	ui: () => tone(660, 0.05, 'square', 0.08),
};

export const audio = {
	init,
	/** a footfall by what is underfoot; walls overhead give it back */
	footstep(on: Surface, echo: boolean) {
		if (!ctx) return;
		const play = (gain: number, delay: number) => {
			const v = 1 + Math.random() * 0.25;
			if (on === 'water') noise(0.18, 0.16 * gain, 900 * v, 0.8, 'bandpass', 300, delay);
			else if (on === 'grass') noise(0.09, 0.07 * gain, 2600 * v, 0.7, 'bandpass', 1400, delay);
			else if (on === 'sand') noise(0.12, 0.09 * gain, 700 * v, 0.6, 'lowpass', 250, delay);
			else if (on === 'ice') noise(0.05, 0.1 * gain, 3800 * v, 3, 'bandpass', 2200, delay);
			else if (on === 'soft') noise(0.06, 0.035 * gain, 180 * v, 1, 'lowpass', undefined, delay);
			else if (on === 'wood') {
				noise(0.05, 0.11 * gain, 420 * v, 4, 'bandpass', undefined, delay);
				tone(110 * v, 0.07, 'sine', 0.07 * gain, 70, delay);
			} else noise(0.07, 0.12 * gain, 280 * v, 1, 'lowpass', undefined, delay);
		};
		play(1, 0);
		if (echo) {
			play(0.35, 0.12);
			play(0.14, 0.25);
		}
	},
	sfx(name: string) {
		if (!ctx) return;
		sfx[name]?.();
	},
	/** thunder after a lightning strike: a crack when close, then a long roll, later and softer the farther off */
	thunder(dist: number) {
		if (!ctx) return;
		const delay = dist / 110;
		const near = Math.max(0, 1 - dist / 160);
		if (near > 0.4) noise(0.18, 0.25 * near, 900, 0.6, 'lowpass', 200, delay);
		swell(between(2.4, 4), 0.12 + 0.25 * near, 220, 'lowpass', 45, 0.7, delay + 0.05);
	},
	/** call every frame: sparse background sound that follows where you are */
	scape(s: Scape, dt: number) {
		if (!ctx || prefs.vol <= 0) return;
		playScape(s, dt);
	},
	setVolume(v: number) {
		prefs.vol = v;
		if (master) master.gain.value = v;
	},
	setMusicVolume(v: number) {
		prefs.musicVol = v;
		if (musicGain) musicGain.gain.value = v;
	},
	music(mode: 'none' | 'town' | 'dungeon' | 'title') {
		if (musicMode === mode) return;
		musicMode = mode;
		musicStep = 0;
		if (ctx) startMusicLoop();
	},
	ambience(on: boolean) {
		if (!ctx) return;
		drone?.stop();
		drone = null;
		if (!on) return;
		const g = ctx.createGain();
		g.gain.value = 0.0001;
		g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 3);
		const lp = ctx.createBiquadFilter();
		lp.type = 'lowpass';
		lp.frequency.value = 260;
		const a = ctx.createOscillator();
		const b = ctx.createOscillator();
		a.type = 'sawtooth';
		b.type = 'sawtooth';
		a.frequency.value = 48;
		b.frequency.value = 48.7;
		const lfo = ctx.createOscillator();
		const lg = ctx.createGain();
		lfo.frequency.value = 0.08;
		lg.gain.value = 90;
		lfo.connect(lg).connect(lp.frequency);
		a.connect(lp);
		b.connect(lp);
		lp.connect(g).connect(master);
		for (const o of [a, b, lfo]) o.start();
		const c = ctx;
		drone = {
			stop() {
				g.gain.cancelScheduledValues(c.currentTime);
				g.gain.setValueAtTime(g.gain.value, c.currentTime);
				g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.8);
				for (const o of [a, b, lfo]) o.stop(c.currentTime + 0.9);
			},
		};
	},
};
