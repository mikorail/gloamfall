// One look for everything: painted art, drawn art and the 3D view all share the same coarse grain.
import { prefs } from './audio';

/** the side, in pixels, that every picture is brought down to */
export const ART_SIZE = 64;
/** how many lines the 3D view is drawn with before it is blown up to the window */
export const VIEW_LINES = 400;

export const pixelLook = () => prefs.pixelArt;

/** the side used for close-ups: bosses and faces in dialogue */
export const ART_SIZE_HD = 128;

/** redraws a canvas at `size`; `hard` keeps outlines crisp by making every pixel either solid or clear */
export function pixelate(c: HTMLCanvasElement, hard = false, size0 = ART_SIZE) {
	if (!pixelLook() || (c.width <= size0 && !hard)) return;
	const full = document.createElement('canvas');
	full.width = c.width;
	full.height = c.height;
	full.getContext('2d')!.drawImage(c, 0, 0);
	const size = Math.min(size0, c.width);
	c.width = c.height = size;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.imageSmoothingQuality = 'high';
	g.drawImage(full, 0, 0, size, size);
	if (!hard) return;
	const data = g.getImageData(0, 0, size, size);
	for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] >= 110 ? 255 : 0;
	g.putImageData(data, 0, 0);
}
