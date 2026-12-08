import { whenArt } from './art';
import { FILE_SPRITES, SPRITE_MASTER_URLS, spriteTex } from './sprites';
import { FILE_TEXTURES, TEX_MASTER_URLS, tex } from './tex';

/** loads the painted art a few pieces at a time while idle, so the first town does not appear blocky */
export function warmArt() {
	// the paintings that variants are mixed from, so a variant is complete the moment it is made
	for (const url of [...TEX_MASTER_URLS(), ...SPRITE_MASTER_URLS()]) whenArt(url, () => {});
	const jobs: (() => void)[] = [...FILE_TEXTURES().map((n) => () => void tex(n)), ...FILE_SPRITES().map((n) => () => void spriteTex(n))];
	const step = () => {
		jobs.splice(0, 3).forEach((job) => job());
		if (jobs.length) setTimeout(step, 60);
	};
	setTimeout(step, 200);
}
