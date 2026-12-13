import { prefs } from './audio';
import { localCalendar } from './culture';
import { spellManaCost } from './magic';
import { armorOf, carryWeight, className, maxCarryWeight, maxHp, maxMp, weaponOf, xpNeeded } from './player';
import { S, clockText } from './state';
import type { SwingDir } from './types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

type Child = string | Node | null | false | undefined;
export function h(tag: string, props: Record<string, unknown> | null, ...kids: Child[]): HTMLElement {
	const e = document.createElement(tag);
	if (props)
		for (const [k, v] of Object.entries(props)) {
			if (k === 'class') e.className = v as string;
			else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
			else if (k === 'disabled') (e as HTMLButtonElement).disabled = !!v;
			else if (v !== false && v != null) e.setAttribute(k, String(v));
		}
	for (const k of kids) if (k) e.append(k as Node | string);
	return e;
}

let closeCb: (() => void) | null = null;
let closable = true;

export const ui = {
	open: false,
	panel(build: (body: HTMLElement) => void, opts: { closable?: boolean; narrow?: boolean; onClose?: () => void } = {}) {
		const box = $('panel').firstElementChild as HTMLElement;
		box.className = 'box' + (opts.narrow ? ' narrow' : '');
		box.replaceChildren();
		build(box);
		closable = opts.closable !== false;
		closeCb = opts.onClose ?? null;
		$('panel').style.display = 'flex';
		this.open = true;
		document.exitPointerLock?.();
		$('hint').style.display = 'none';
	},
	rerender(build: (body: HTMLElement) => void) {
		const box = $('panel').firstElementChild as HTMLElement;
		const top = box.scrollTop;
		box.replaceChildren();
		build(box);
		box.scrollTop = top;
	},
	close() {
		if (!this.open) return;
		$('panel').style.display = 'none';
		this.open = false;
		const cb = closeCb;
		closeCb = null;
		cb?.();
	},
	tryEscape() {
		if (this.open && closable) this.close();
	},
	/** hides or shows the key list, remembering the choice */
	toggleKeyHelp() {
		const shut = document.getElementById('keys')?.classList.toggle('shut');
		localStorage.setItem('gloamfall.keysShut', shut ? '1' : '');
	},

	log(msg: string, cls = '') {
		const l = $('log');
		l.append(h('div', { class: cls }, msg));
		while (l.children.length > 6) l.firstElementChild!.remove();
	},
	floatNum(text: string, x: number, y: number, cls = '') {
		const f = $('floats');
		const el = h('div', { class: 'fnum ' + cls, style: `left:${Math.round(x)}px;top:${Math.round(y)}px` }, text);
		f.append(el);
		setTimeout(() => el.remove(), 860);
	},
	prompt(t: string | null) {
		const p = $('prompt');
		p.style.display = t ? 'block' : 'none';
		if (t) p.textContent = t;
	},
	target(name: string | null, frac = 1) {
		const t = $('target');
		t.style.display = name ? 'block' : 'none';
		if (!name) return;
		$('tname').textContent = name;
		$('hpt').style.width = Math.max(0, frac * 100) + '%';
	},
	hintClick(on: boolean) {
		$('hint').style.display = on ? 'block' : 'none';
	},
	hurt() {
		const e = $('hurt');
		e.style.opacity = '1';
		setTimeout(() => (e.style.opacity = '0'), 120);
	},
	onSwing: null as ((stroke: 'slash' | 'stab' | 'chop' | 'thrust') => void) | null,
	swing(wtype?: string, dir?: SwingDir) {
		const w = $('weapon');
		w.classList.remove('swing-slash', 'swing-stab', 'swing-chop', 'swing-thrust');
		void w.offsetWidth;
		const cls =
			dir === 'thrust'
				? 'swing-stab'
				: dir === 'chop'
					? 'swing-chop'
					: dir === 'slash'
						? 'swing-slash'
						: wtype === 'dagger'
							? 'swing-stab'
							: wtype === 'axe' || wtype === 'mace'
								? 'swing-chop'
								: wtype === 'staff'
									? 'swing-thrust'
									: 'swing-slash';
		w.classList.add(cls);
		this.onSwing?.(cls.slice(6) as 'slash' | 'stab' | 'chop' | 'thrust');
	},
	showHud(on: boolean) {
		$('hud').style.display = on ? 'block' : 'none';
	},
	applyA11y() {
		document.body.classList.toggle('hi-contrast', !!prefs.highContrast);
		document.body.classList.toggle('lg-text', !!prefs.largeText);
	},
	/** the picture of the weapon being rasterised */
	weaponDrawn: null as HTMLImageElement | null,
	weaponArt() {
		const w = weaponOf(S.player);
		const tier = w.tier;
		const cols = ['#9a8a7a', '#b8bcc4', '#dfe6f0', '#f0f4ff', '#9fd0ff', '#5a4a7a', '#c83030'];
		const blade = cols[Math.min(6, tier)];
		const glow = w.enchant ? (w.enchant.element === 'fire' ? '#ff6a20' : w.enchant.element === 'frost' ? '#7be0ff' : '#c080ff') : null;
		const filter = glow ? `filter:drop-shadow(0 0 8px ${glow})` : '';
		let svg = '';
		if (S.player.beastForm) {
			svg = `<svg viewBox="0 0 90 260"><path d="M22,100 L30,22 L42,100 M44,95 L54,18 L64,95 M62,106 L76,38 L78,118" fill="#d8cfc0" stroke="#522" stroke-width="2"/><rect x="20" y="100" width="58" height="160" rx="14" fill="#4a382c"/></svg>`;
		} else if (!w.uid) {
			svg = `<svg viewBox="0 0 90 260"><rect x="30" y="140" width="30" height="120" rx="12" fill="#d0a080" stroke="#422" stroke-width="2"/></svg>`;
		} else if (w.wtype === 'staff' || w.name.includes('Staff')) {
			svg = `<svg style="${filter}" viewBox="0 0 90 260"><rect x="40" y="24" width="10" height="236" fill="#6a4a2a"/><circle cx="45" cy="24" r="16" fill="${glow ?? '#7bd0ff'}" stroke="#2a4a8a" stroke-width="3"/></svg>`;
		} else if (w.wtype === 'axe' || w.name.includes('Axe')) {
			svg = `<svg style="${filter}" viewBox="0 0 90 260"><rect x="40" y="45" width="10" height="215" fill="#6a4a2a"/><path d="M48,26 Q86,20 84,78 Q68,94 48,78 Z" fill="${blade}" stroke="#222" stroke-width="2"/></svg>`;
		} else if (w.wtype === 'mace' || w.name.includes('Mace')) {
			svg = `<svg style="${filter}" viewBox="0 0 90 260"><rect x="40" y="64" width="10" height="196" fill="#6a4a2a"/><polygon points="24,18 45,4 66,18 68,62 22,62" fill="${blade}" stroke="#222" stroke-width="2"/></svg>`;
		} else if (w.wtype === 'dagger' || w.name.includes('Dagger')) {
			svg = `<svg style="${filter}" viewBox="0 0 90 260"><polygon points="45,56 54,82 51,182 39,182 36,82" fill="${blade}" stroke="#222" stroke-width="2"/><rect x="26" y="182" width="38" height="7" fill="#a88a3a" stroke="#222"/><rect x="41" y="189" width="8" height="40" fill="#4a3220"/></svg>`;
		} else {
			svg = `<svg style="${filter}" viewBox="0 0 90 260"><polygon points="45,0 58,20 54,170 36,170 32,20" fill="${blade}" stroke="#222" stroke-width="2"/><rect x="18" y="170" width="54" height="9" fill="#a88a3a" stroke="#222"/><rect x="40" y="179" width="10" height="46" fill="#4a3220"/></svg>`;
		}
		const host = $('weapon');
		host.innerHTML = svg;
		if (!prefs.pixelArt) return;
		// drawn coarse, to match the grain of everything behind it
		const style = host.querySelector('svg')?.getAttribute('style') ?? '';
		const img = new Image();
		img.onload = () => {
			// a later weapon may already be in hand
			if (this.weaponDrawn !== img) return;
			const c = document.createElement('canvas');
			c.width = 36;
			c.height = 104;
			c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
			c.style.cssText = `width:100%;height:100%;image-rendering:pixelated;${style}`;
			host.replaceChildren(c);
		};
		this.weaponDrawn = img;
		img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="104"'))}`;
	},
	hud(loc: string, buffText = '', statusTag = '', weatherLabel = '') {
		const p = S.player;
		const mh = maxHp(p);
		const mm = maxMp(p);
		const aff = p.affliction && p.affliction !== 'none' ? ` [${p.beastForm ? 'BEAST' : p.affliction.toUpperCase()}]` : '';
		$('who').textContent = `${p.name} · ${className(p)} Lv ${p.lvl}${aff}`;
		$('tags').textContent = statusTag.replace(/^\s*·\s*/, '');
		$('hpb').style.width = Math.min(100, Math.max(0, (p.hp / mh) * 100)) + '%';
		$('mpb').style.width = Math.min(100, Math.max(0, (p.mp / mm) * 100)) + '%';
		$('xpb').style.width = Math.min(100, (p.xp / xpNeeded(p.lvl)) * 100) + '%';
		const bty = S.society.bounty > 0 ? ` · Bounty ${S.society.bounty}g` : '';
		const wt = `${carryWeight(p)}/${Math.round(maxCarryWeight(p))}kg`;
		$('gp').textContent = `HP ${Math.ceil(p.hp)}/${mh} · MP ${Math.floor(p.mp)}/${mm} · AC ${armorOf(p)} · ${p.gold}g${bty}`;
		const active = p.spells?.find((s) => s.id === p.activeSpell) ?? p.spells?.[0];
		$('sp').textContent = `${active ? `${active.name} (${spellManaCost(active, p)}MP)` : ''} · Arr:${p.arrows} · Picks:${p.lockpicks}${p.bombs ? ` · Bombs:${p.bombs}` : ''}${p.snares ? ` · Snares:${p.snares}` : ''} · Party:${S.companions.length} · Wt:${wt}`;
		const curSet = S.world.settlements.find((s) => s.id === S.settlementId);
		const cal = localCalendar(S.world, curSet, S.day);
		const wx = weatherLabel ? ` · ${weatherLabel}` : '';
		$('loc').textContent = `${loc} · ${cal.text} · ${clockText()}${wx}${cal.feast ? ` · ★ ${cal.feast.name}` : ''}`;
		$('buffs').textContent = buffText;
	},
};

export function dungeonName(id: string): string {
	// a contract may point at a dungeon on another planet
	const worlds = [S.world, ...(S.universe?.planets.map((p) => p?.world) ?? [])];
	for (const w of worlds) {
		const d = w?.dungeons.find((d) => d.id === id);
		if (d) return d.name;
	}
	return id;
}
