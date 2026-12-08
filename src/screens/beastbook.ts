// Your tamed beasts, and the book of every animal you have recorded, drawn from life.
import { outline } from '../cards';
import { cutoutTex } from '../sprites';
import * as THREE from 'three';
import { audio } from '../audio';
import { Fauna, animalArt } from '../fauna';
import { genomeOf, type Creature } from '../genesis';
import type { Pet } from '../lifesim';
import { PALETTES, type Look } from '../looks';
import { HUNGER, feedPet, hungry } from '../pets';
import { S, save } from '../state';
import { h, ui } from '../ui';
import { btn, hooks } from './shared';

export function petsScreen() {
	const render = (b: HTMLElement) => {
		const again = () => {
			save();
			hooks.syncCompanions();
			ui.rerender(render);
		};
		const row = (p: Pet) =>
			h(
				'div',
				{ class: 'row' },
				h(
					'div',
					{ class: 'n' },
					h('div', { class: 'gold' }, `${p.name} (Lv ${p.lvl})`),
					h('div', { class: hungry(p) ? 'd bad' : 'd' }, `HP ${Math.ceil(p.hp)}/${p.maxHp} · ${hungry(p) ? `hungry (unfed ${HUNGER}+ days), fighting at half strength` : 'content'}${p.rideable ? (p.flies ? ' · can be flown' : ' · can be ridden') : ''}`),
					h(
						'div',
						{ class: 'pills' },
						...(['follow', 'stay', 'guard', 'passive'] as const).map((order) => btn(order, () => { p.order = order; again(); }, false, (p.order ?? 'follow') === order ? 'sel' : '')),
						btn('Feed', () => {
							const food = feedPet(p);
							if (!food) return ui.log('You carry nothing it would eat.', 'info');
							audio.sfx('harvest');
							ui.log(`${p.name} eats the ${food}.`, 'good');
							again();
						}),
						p.rideable && btn(S.mount === p.id ? 'Dismount' : 'Ride', () => { S.mount = S.mount === p.id ? undefined : p.id; again(); }),
						btn('Release', () => {
							S.lifeSim.pets.splice(S.lifeSim.pets.indexOf(p), 1);
							if (S.mount === p.id) S.mount = undefined;
							again();
						}),
					),
				),
			);
		b.append(
			h('h2', null, `Your beasts (${S.lifeSim.pets.length}/2)`),
			...(S.lifeSim.pets.length ? S.lifeSim.pets.map(row) : [h('div', { class: 'dim' }, 'No beast follows you. Approach one in the wild, feed it and soothe it.')]),
			h('div', { class: 'foot' }, btn('Bestiary', () => bestiaryScreen()), btn('Close', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

const LAYERS = [undefined, 'deep', 'sea', 'sky'] as const;

/** the recorded animal of that name, wherever in this world it lives */
export function findSpecies(name: string): { creature: Creature; home: string } | null {
	for (const layer of LAYERS) {
		for (const look of Object.keys(PALETTES) as Look[]) {
			const creature = genomeOf(S.world.seed, look, layer).fauna.find((f) => f.name === name);
			if (creature) return { creature, home: layer ? `${layer === 'deep' ? 'underground' : layer === 'sea' ? 'undersea' : 'sky'} ${look}` : look };
		}
	}
	return null;
}

const portraits = new Map<string, string>();
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; fauna: Fauna } | null = null;

/** a picture of one animal, taken once and kept */
function portrait(c: Creature): string {
	const key = `${S.world.seed}:${c.name}`;
	const known = portraits.get(key);
	if (known) return known;
	// a painted animal shows its painting (tinted for a world's own species) once it has loaded
	const paint = animalArt(c);
	if (paint) {
		const tex = cutoutTex(paint.art);
		const img = tex.image as HTMLCanvasElement;
		if (outline(paint.art, tex)) {
			const cv = document.createElement('canvas');
			cv.width = 160;
			cv.height = 120;
			const g = cv.getContext('2d')!;
			g.imageSmoothingEnabled = false;
			g.drawImage(img, 20, 0, 120, 120);
			if (paint.tint !== 0xffffff) {
				g.globalCompositeOperation = 'multiply';
				g.fillStyle = `#${paint.tint.toString(16).padStart(6, '0')}`;
				g.fillRect(0, 0, 160, 120);
				g.globalCompositeOperation = 'destination-in';
				g.drawImage(img, 20, 0, 120, 120);
			}
			const url = cv.toDataURL();
			if (portraits.size >= 120) portraits.delete(portraits.keys().next().value!);
			portraits.set(key, url);
			return url;
		}
	}
	if (!studio) {
		const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
		renderer.setSize(160, 120);
		const scene = new THREE.Scene();
		const sun = new THREE.DirectionalLight(0xffffff, 2.2);
		sun.position.set(2, 3, 2);
		scene.add(sun, new THREE.AmbientLight(0xffffff, 0.9));
		studio = { renderer, scene, camera: new THREE.PerspectiveCamera(35, 4 / 3, 0.1, 60), fauna: new Fauna(scene) };
	}
	const { renderer, scene, camera, fauna } = studio;
	const model = fauna.model(c);
	scene.add(model);
	const box = new THREE.Box3().setFromObject(model);
	const middle = box.getCenter(new THREE.Vector3());
	const reach = Math.max(...box.getSize(new THREE.Vector3()).toArray()) * 1.35;
	camera.position.set(middle.x + reach * 0.55, middle.y + reach * 0.3, middle.z + reach * 0.75);
	camera.lookAt(middle);
	renderer.render(scene, camera);
	scene.remove(model);
	const url = renderer.domElement.toDataURL();
	// a painting still loading replaces this stand-in next time the page is drawn
	if (paint) return url;
	if (portraits.size >= 120) portraits.delete(portraits.keys().next().value!);
	portraits.set(key, url);
	return url;
}

const PER_PAGE = 8;

export function bestiaryScreen(page = 0) {
	ui.panel(
		(b) => {
			const all = [...(S.discovered ?? [])].reverse();
			const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
			const shown = all.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((name) => {
				const found = findSpecies(name);
				const c = found?.creature;
				return h(
					'div',
					{ class: 'row' },
					c ? h('img', { src: portrait(c), width: 96, height: 72, alt: name }) : h('div', { style: 'width:96px' }),
					h('div', { class: 'n' }, h('div', { class: 'gold' }, name), h('div', { class: 'd' }, c ? `${c.temper} ${c.diet} of the ${found!.home} · about ${(c.size * 1.2).toFixed(1)}m · ${c.eyes} eye${c.eyes > 1 ? 's' : ''}${c.legs ? ` · ${c.legs} legs` : ''}${c.horns ? ` · ${c.horns} horns` : ''}` : 'Recorded on another world.')),
				);
			});
			b.append(
				h('h2', null, `Bestiary — ${all.length} recorded`),
				...(shown.length ? shown : [h('div', { class: 'dim' }, 'Nothing recorded yet. Approach animals in the wild and observe them.')]),
				h('div', { class: 'foot' }, btn('Earlier', () => bestiaryScreen(page - 1), page <= 0), btn('Later', () => bestiaryScreen(page + 1), page >= pages - 1), btn('Close', () => ui.close())),
			);
		},
		{ onClose: () => hooks.resume() },
	);
}
