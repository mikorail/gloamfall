// Graphics presets.
export type Quality = 'low' | 'medium' | 'high';

export const QUALITY: Record<Quality, { pixels: number; view: number; crowd: number; clouds: boolean; skyline: boolean }> = {
	low: { pixels: 0.6, view: 0.7, crowd: 0.35, clouds: false, skyline: false },
	medium: { pixels: 0.85, view: 0.85, crowd: 0.65, clouds: true, skyline: true },
	high: { pixels: 1, view: 1, crowd: 1, clouds: true, skyline: true },
};
