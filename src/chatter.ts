// Street life you can overhear: people call things out and trade news, shown as speech over their heads.
import { RNG } from './rng';
import { bark, gossipPair } from './speech';
import { h } from './ui';

export interface Speaker {
	id: string;
	/** live position, read every frame so the words follow them */
	at: () => { x: number; y: number; z: number };
	guard?: boolean;
}

export interface ChatterScene {
	setting: string[];
	speakers: Speaker[];
	px: number;
	pz: number;
	/** false while a panel is open or a fight is on */
	quiet: boolean;
	sees: (x: number, z: number) => boolean;
	project: (x: number, y: number, z: number) => { x: number; y: number; visible: boolean };
}

interface Bubble {
	el: HTMLElement;
	who: Speaker;
	life: number;
	delay: number;
}

export class Chatter {
	private bubbles: Bubble[] = [];
	private next = 4;
	private talk = 14;
	private rng = new RNG(Date.now() >>> 0);

	clear() {
		for (const b of this.bubbles) b.el.remove();
		this.bubbles = [];
		this.next = 3;
		this.talk = 12;
	}

	private say(who: Speaker, text: string, delay = 0) {
		const short = text.length > 170 ? `${text.slice(0, text.lastIndexOf(' ', 166))}…` : text;
		const el = h('div', { class: 'bubble' }, short);
		el.style.display = 'none';
		document.getElementById('floats')!.append(el);
		this.bubbles.push({ el, who, delay, life: 2.4 + short.length * 0.045 });
	}

	update(dt: number, s: ChatterScene) {
		this.next -= dt;
		this.talk -= dt;
		if (!s.quiet && this.bubbles.length === 0 && (this.next <= 0 || this.talk <= 0)) {
			const dist = (w: Speaker) => Math.hypot(w.at().x - s.px, w.at().z - s.pz);
			const near = s.speakers.filter((w) => dist(w) > 1.2 && dist(w) < 9 && s.sees(w.at().x, w.at().z));
			if (this.talk <= 0) {
				const a = near.length > 1 ? this.rng.pick(near) : null;
				const b = a && near.find((o) => o !== a && Math.hypot(o.at().x - a.at().x, o.at().z - a.at().z) < 5);
				const pair = b ? gossipPair(this.rng.int(0, 1e9)) : null;
				if (a && b && pair) {
					this.say(a, pair[0]);
					this.say(b, pair[1], 3.2);
					this.talk = this.rng.range(35, 60);
					this.next = 12;
				} else this.talk = 6;
			} else if (near.length) {
				const who = this.rng.pick(near);
				const setting = who.guard ? 'guard' : this.rng.pick(s.setting);
				this.say(who, bark(setting, this.rng.int(0, 1e9)));
				this.next = this.rng.range(7, 13);
			} else this.next = 2;
		}
		for (const b of this.bubbles.slice()) {
			if (b.delay > 0) {
				b.delay -= dt;
				continue;
			}
			b.life -= dt;
			const p = b.who.at();
			const spot = s.project(p.x, p.y, p.z);
			const show = !s.quiet && spot.visible && Math.hypot(p.x - s.px, p.z - s.pz) < 14;
			b.el.style.display = show ? 'block' : 'none';
			b.el.style.left = `${Math.round(spot.x)}px`;
			b.el.style.top = `${Math.round(spot.y)}px`;
			if (b.life <= 0) {
				b.el.remove();
				this.bubbles.splice(this.bubbles.indexOf(b), 1);
			}
		}
	}
}
