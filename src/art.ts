// Painted art files, each fetched once and shared by every texture made from it.
const images = new Map<string, { img: HTMLImageElement; waiting: ((img: HTMLImageElement) => void)[] }>();

/** hands over the picture at `url`: at once when it is already loaded, so no stand-in is ever shown */
export function whenArt(url: string, use: (img: HTMLImageElement) => void) {
	let entry = images.get(url);
	if (!entry) {
		const made = { img: new Image(), waiting: [] as ((img: HTMLImageElement) => void)[] };
		images.set(url, (entry = made));
		made.img.onload = () => made.waiting.splice(0).forEach((f) => f(made.img));
		// a failed fetch is tried again by the next texture that asks
		made.img.onerror = () => images.delete(url);
		made.img.src = url;
	}
	if (entry.img.complete && entry.img.naturalWidth) use(entry.img);
	else entry.waiting.push(use);
}
