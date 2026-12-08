import { pinKey, togglePin } from '../guide';
import { travelHours, type TravelMode,type TravelPace } from '../overworld';
import { S, save } from '../state';
import { h, ui } from '../ui';
import { riftsOn } from '../universe';
import { hooks, btn } from './shared';

// ---------- 44-region zoomable overworld map ----------
export function overworldMap() {
	const curSet = S.world.settlements.find((s) => s.id === S.settlementId) ?? S.world.settlements[0];
	let zoomRegion: number | null = curSet?.regionIdx ?? null;
	let search = '';
	let selected: { kind: 'settlement' | 'dungeon'; id: string } | null = null;
	type MapLayer = 'surface' | 'deep' | 'sky' | 'sea';
	const LAYER_NAME: Record<MapLayer, string> = { surface: 'Surface', deep: 'Underground', sky: 'Sky', sea: 'Undersea' };
	let layer: MapLayer = curSet?.layer ?? 'surface';
	const layers = (Object.keys(LAYER_NAME) as MapLayer[]).filter((l) => l === 'surface' || S.world.settlements.some((s) => s.layer === l));
	// the underground is shown one level at a time
	let depth = curSet?.depth ?? 1;
	const levels = (S.world.layerInfo ?? []).filter((l) => l.kind === 'deep');
	const realms = S.world.realms;
	/** the realm holding the middle of a zoom sector, or the nearest one named there */
	const realmNear = (sector: number) => {
		const x = Math.floor((((sector % 11) + 0.5) / 11) * S.world.w);
		const y = Math.floor(((Math.floor(sector / 11) + 0.5) / 4) * S.world.h);
		return realms?.find((r) => r.id === S.world.stateGrid?.[y * S.world.w + x])?.name ?? 'Open Sea';
	};
	const riftTowns = new Set(riftsOn(S.universe).map((r) => r.here.settlementId));
	let mode: TravelMode = S.society.hasHorse ? 'horse' : 'foot';
	let pace: TravelPace = 'cautious';

	const RW = 11;
	const RH = 4;

	const render = (b: HTMLElement) => {
		// dungeons and wonders are surface places
		const towns = S.world.settlements.filter((s) => (s.layer ?? 'surface') === layer && (layer !== 'deep' || (s.depth ?? 1) === depth));
		const delves = layer === 'surface' ? S.world.dungeons : [];
		const c = h('canvas', {
			width: 660,
			height: 360,
			style: 'width:100%;max-width:660px;background:#12100c;border:1px solid var(--edge);display:block;margin:0 auto;cursor:pointer',
		}) as HTMLCanvasElement;
		const g = c.getContext('2d')!;
		const W = S.world.w;
		const H = S.world.h;

		const climateCol: Record<string, string> = {
			temperate: '#2c4628',
			moor: '#344038',
			highland: '#4e483c',
			frost: '#5b7080',
			mire: '#253b36',
			ash: '#4b3328',
			desert: '#8c7848',
		};

		const useSectors = S.world.regions.length === 44 || S.world.settlements.length > 120;
		let vx0 = 0;
		let vy0 = 0;
		let vw = W;
		let vh = H;
		if (zoomRegion != null && useSectors) {
			const rx = zoomRegion % RW;
			const ry = Math.floor(zoomRegion / RW);
			vx0 = Math.floor((rx / RW) * W);
			vy0 = Math.floor((ry / RH) * H);
			vw = Math.ceil(W / RW) + 1;
			vh = Math.ceil(H / RH) + 1;
		}
		const sx = c.width / vw;
		const sy = c.height / vh;

		// True Realmforge 13-Biome + Bathymetric Ocean + Mountain Relief + Rivers + Roads Atlas!
		const rfBiomeCol: Record<number, string> = {
			0: '#163c64', // Marine/Ocean
			1: '#c89e5a', // Hot Desert
			2: '#a89a70', // Cold Desert
			3: '#9ea854', // Savanna
			4: '#6e944a', // Grassland
			5: '#528c42', // Tropical Seasonal Forest
			6: '#3d7438', // Temperate Deciduous Forest
			7: '#236436', // Tropical Rainforest
			8: '#2c6848', // Temperate Rainforest
			9: '#3a5c4c', // Taiga
			10: '#768c8e', // Tundra
			11: '#c4dce8', // Glacier / Ice
			12: '#355644', // Wetland / Mire
		};
		for (let y = vy0; y < Math.min(H, vy0 + vh); y++) {
			for (let x = vx0; x < Math.min(W, vx0 + vw); x++) {
				const idx = y * W + x;
				const hh = S.world.heights?.[idx];
				const bb = S.world.biomes?.[idx];
				if (hh !== undefined && hh < 20) {
					// Bathymetric ocean depth shading (deep navy -> coastal turquoise)
					g.fillStyle = hh < 10 ? '#0d2848' : hh < 16 ? '#143c68' : '#245c8a';
				} else if (bb !== undefined && rfBiomeCol[bb]) {
					g.fillStyle = rfBiomeCol[bb];
				} else {
					g.fillStyle = climateCol[S.world.climates[idx]] ?? '#2c4628';
				}
				g.fillRect((x - vx0) * sx, (y - vy0) * sy, sx + 1, sy + 1);
				// Mountain peak snow/relief highlight
				if (hh !== undefined && hh > 65) {
					g.fillStyle = hh > 82 ? 'rgba(240,248,255,0.55)' : 'rgba(180,170,155,0.32)';
					g.fillRect((x - vx0) * sx, (y - vy0) * sy, sx + 1, sy + 1);
				}
				// Realmforge Blue Rivers
				if ((S.world.rivers?.[idx] ?? 0) > 0 && (hh === undefined || hh >= 20)) {
					g.fillStyle = '#3898e0';
					const rw = zoomRegion == null ? 0.5 : 0.16;
					g.fillRect((x - vx0) * sx + sx * (0.5 - rw / 2), (y - vy0) * sy + sy * (0.5 - rw / 2), Math.max(2, sx * rw), Math.max(2, sy * rw));
				}
				// Realmforge Trade Roads
				if ((S.world.roads?.[idx] ?? 0) > 0 && (hh === undefined || hh >= 20)) {
					g.fillStyle = 'rgba(220,185,115,0.75)';
					const dw = zoomRegion == null ? 0.4 : 0.12;
					g.fillRect((x - vx0) * sx + sx * (0.5 - dw / 2), (y - vy0) * sy + sy * (0.5 - dw / 2), Math.max(1.5, sx * dw), Math.max(1.5, sy * dw));
				}
			}
		}
		// Plot Realmforge World Wonders / Monuments as golden stars!
		for (const wd of layer === 'surface' ? S.world.wonders ?? [] : []) {
			if (wd.x < vx0 || wd.x >= vx0 + vw || wd.y < vy0 || wd.y >= vy0 + vh) continue;
			g.fillStyle = '#ffe050';
			g.font = 'bold 12px Georgia,serif';
			g.fillText('★', (wd.x - vx0 + 0.3) * sx, (wd.y - vy0 + 0.7) * sy);
		}

		// labels are collected first, then placed by importance so none overlap
		const queue: { x: number; y: number; text: string; color: string; font: string; rank: number }[] = [];
		const label = (x: number, y: number, text: string, color: string, rank: number, font = '10px Georgia,serif') => queue.push({ x, y, text, color, font, rank });
		// underground: dim the cells that are solid rock at this level
		const mask = layer === 'deep' ? levels.find((l) => l.depth === depth)?.open : undefined;
		if (mask) {
			g.fillStyle = 'rgba(8,5,4,0.78)';
			for (let y = vy0; y < Math.min(H, vy0 + vh); y++) for (let x = vx0; x < Math.min(W, vx0 + vw); x++) if (mask[y * W + x] === '0') g.fillRect((x - vx0) * sx, (y - vy0) * sy, sx + 1, sy + 1);
		}
		// true realm borders from the export
		const grid = realms && layer === 'surface' ? S.world.stateGrid : undefined;
		if (grid) {
			g.fillStyle = 'rgba(255,236,190,0.65)';
			for (let y = vy0; y < Math.min(H, vy0 + vh); y++)
				for (let x = vx0; x < Math.min(W, vx0 + vw); x++) {
					const i = y * W + x;
					if (x + 1 < W && grid[i + 1] !== grid[i] && (grid[i] || grid[i + 1])) g.fillRect((x + 1 - vx0) * sx - 0.75, (y - vy0) * sy, 1.5, sy);
					if (y + 1 < H && grid[i + W] !== grid[i] && (grid[i] || grid[i + W])) g.fillRect((x - vx0) * sx, (y + 1 - vy0) * sy - 0.75, sx, 1.5);
				}
		}
		if (zoomRegion == null && useSectors) {
			// Province-level view: realm names for imported worlds, otherwise the 44 sectors
			g.strokeStyle = 'rgba(232,220,192,0.25)';
			g.font = '10px Georgia,serif';
			for (let r = 0; r < (realms ? 0 : 44); r++) {
				const rx = r % RW;
				const ry = Math.floor(r / RW);
				const x0 = ((rx / RW) * W) * sx;
				const y0 = ((ry / RH) * H) * sy;
				const rw = (W / RW) * sx;
				const rh = (H / RH) * sy;
				g.strokeRect(x0, y0, rw, rh);
				g.fillStyle = r === curSet.regionIdx ? '#8bf09b' : '#e8dcc0';
				const rLabel = S.world.regions[r] ?? `Sector ${r + 1}`;
				g.fillText(rLabel.slice(0, 10), x0 + 3, y0 + 13);
			}
			// largest realms are named first; smaller ones only where there is room
			(layer === 'surface' ? realms ?? [] : []).forEach((r, n) => {
				const text = r.name.slice(0, 14);
				label(((r.cell % W) + 0.5) * sx - text.length * 2.6, (Math.floor(r.cell / W) + 0.5) * sy, text, r.id === curSet.stateId ? '#8bf09b' : '#fff2cc', r.id === curSet.stateId ? 0 : 1 + n / 1000);
			});
			// Plot all burgs cleanly (tiny dots for villages/towns, bright squares for cities)
			for (const s of towns) {
				const isCur = s.id === S.settlementId;
				const isRift = riftTowns.has(s.id);
				g.fillStyle = isCur ? '#8bf09b' : isRift ? '#e060ff' : s.kind === 'city' ? '#ffe066' : 'rgba(220,210,185,0.55)';
				const sz = isCur || isRift ? 6 : s.kind === 'city' ? 4 : 2;
				g.fillRect((s.x - vx0) * sx - sz / 2, (s.y - vy0) * sy - sz / 2, sz, sz);
			}
		} else {
			// Sector/Region-level view: plot all settlements & dungeons with label decluttering
			const inView = (x: number, y: number) => x >= vx0 && x < vx0 + vw && y >= vy0 && y < vy0 + vh;
			for (const d of delves) {
				const dx = d.x ?? 4;
				const dy = d.y ?? 4;
				if (!inView(dx, dy)) continue;
				const px = (dx - vx0 + 0.5) * sx;
				const py = (dy - vy0 + 0.5) * sy;
				const isSel = selected?.kind === 'dungeon' && selected.id === d.id;
				g.fillStyle = isSel ? '#ffe066' : d.unique ? '#ff5030' : '#d06060';
				g.beginPath();
				g.arc(px, py, d.unique ? 6 : 4, 0, Math.PI * 2);
				g.fill();
				label(px + 8, py + 3, d.name, isSel ? '#ffe066' : '#ff9078', isSel ? 0 : d.unique ? 3 : 5);
			}
			for (const s of towns) {
				if (!inView(s.x, s.y)) continue;
				const px = (s.x - vx0 + 0.5) * sx;
				const py = (s.y - vy0 + 0.5) * sy;
				const isCur = s.id === S.settlementId;
				const isSel = selected?.kind === 'settlement' && selected.id === s.id;
				g.fillStyle = isCur ? '#8bf09b' : isSel ? '#ffe066' : s.kind === 'city' ? '#fff' : '#d8ccb0';
				const sz = s.kind === 'city' ? 10 : s.kind === 'town' ? 7 : 5;
				g.fillRect(px - sz / 2, py - sz / 2, sz, sz);
				const isRift = riftTowns.has(s.id);
				if (isRift) g.fillStyle = '#e060ff';
				if (isRift) g.fillRect(px - sz / 2, py - sz / 2, sz, sz);
				label(px + 8, py + 4, `${s.name}${s.port ? ' ⚓' : ''}${isRift ? ' ◈' : ''}`, isCur ? '#8bf09b' : isSel ? '#ffe066' : isRift ? '#f0a0ff' : '#ffffff', isCur || isSel ? 0 : isRift ? 1 : s.kind === 'city' ? 2 : s.kind === 'town' ? 4 : 6, s.kind === 'city' ? 'bold 11px Georgia,serif' : '10px Georgia,serif');
			}
			// Draw active on-foot Waypoint beacon line
			if (S.waypoint && inView(S.waypoint.x, S.waypoint.y)) {
				const cxp = (curSet.x - vx0 + 0.5) * sx;
				const cyp = (curSet.y - vy0 + 0.5) * sy;
				const wxp = (S.waypoint.x - vx0 + 0.5) * sx;
				const wyp = (S.waypoint.y - vy0 + 0.5) * sy;
				g.strokeStyle = '#ffd850';
				g.setLineDash([4, 4]);
				g.beginPath();
				g.moveTo(cxp, cyp);
				g.lineTo(wxp, wyp);
				g.stroke();
				g.setLineDash([]);
			}
		}

		c.onclick = (ev) => {
			const rect = c.getBoundingClientRect();
			const mx = vx0 + ((ev.clientX - rect.left) / rect.width) * vw;
			const my = vy0 + ((ev.clientY - rect.top) / rect.height) * vh;
			if (zoomRegion == null && useSectors) {
				const rx = Math.min(RW - 1, Math.max(0, Math.floor((mx / W) * RW)));
				const ry = Math.min(RH - 1, Math.max(0, Math.floor((my / H) * RH)));
				zoomRegion = ry * RW + rx;
				ui.rerender(render);
				return;
			}
			let best: typeof selected = null;
			let bd = 1.8;
			for (const s of towns) {
				const d = Math.hypot(s.x + 0.5 - mx, s.y + 0.5 - my);
				if (d < bd) { bd = d; best = { kind: 'settlement', id: s.id }; }
			}
			for (const dng of delves) {
				const d = Math.hypot((dng.x ?? 0) + 0.5 - mx, (dng.y ?? 0) + 0.5 - my);
				if (d < bd) { bd = d; best = { kind: 'dungeon', id: dng.id }; }
			}
			if (best) {
				selected = best;
				ui.rerender(render);
			}
		};

		if (zoomRegion != null && layer === 'surface') {
			g.font = 'italic 10px Georgia,serif';
			const used = new Set<number>();
			for (const m of S.world.landmarks ?? []) {
				const x = m.cell % W;
				const y = Math.floor(m.cell / W);
				if (x < vx0 || x >= vx0 + vw || y < vy0 || y >= vy0 + vh || used.has(m.cell)) continue;
				used.add(m.cell);
				label((x - vx0 + 0.1) * sx, (y - vy0 + 0.95) * sy, `▲ ${m.name.slice(0, 26)}`, '#a8f0ff', 3.5, 'italic 10px Georgia,serif');
			}
		}

		const taken: [number, number, number, number][] = [];
		for (const l of queue.sort((a, b) => a.rank - b.rank)) {
			if (taken.length >= (zoomRegion == null ? 34 : 24) && l.rank > 0) break;
			g.font = l.font;
			const wide = g.measureText(l.text).width + 6;
			// kept inside the canvas and clear of every label already placed
			const x = Math.max(2, Math.min(c.width - wide - 2, l.x));
			const y = Math.max(11, Math.min(c.height - 4, l.y));
			if (l.rank > 0 && taken.some(([ax, ay, aw, ah]) => x < ax + aw + 4 && x + wide + 4 > ax && y - 10 < ay + ah + 2 && y + 5 > ay)) continue;
			taken.push([x, y - 10, wide, 13]);
			g.fillStyle = 'rgba(10,8,6,0.74)';
			g.fillRect(x, y - 10, wide, 13);
			g.fillStyle = l.color;
			g.fillText(l.text, x + 3, y);
		}

		// Quick Find search across all ~1,280+ locations
		const searchIn = h('input', { type: 'text', placeholder: `Find any of ${S.world.settlements.length + S.world.dungeons.length} locations…`, value: search }) as HTMLInputElement;
		searchIn.addEventListener('input', () => {
			search = searchIn.value;
			const q = search.trim().toLowerCase();
			if (q.length >= 2) {
				const hitS = S.world.settlements.find((s) => s.name.toLowerCase().includes(q));
				if (hitS) {
					selected = { kind: 'settlement', id: hitS.id };
					layer = hitS.layer ?? 'surface';
					depth = hitS.depth ?? depth;
					if (hitS.regionIdx != null) zoomRegion = hitS.regionIdx;
					ui.rerender(render);
					return;
				}
				const hitD = S.world.dungeons.find((d) => d.name.toLowerCase().includes(q));
				if (hitD) {
					selected = { kind: 'dungeon', id: hitD.id };
					layer = 'surface';
					if (hitD.regionIdx != null) zoomRegion = hitD.regionIdx;
					ui.rerender(render);
				}
			}
		});

		const info = h('div', { style: 'margin-top:8px' });
		if (selected) {
			const target =
				selected.kind === 'settlement'
					? S.world.settlements.find((s) => s.id === selected!.id)
					: S.world.dungeons.find((d) => d.id === selected!.id);
			if (target) {
				const tx = target.x ?? 5;
				const ty = target.y ?? 5;
				const canShip = S.society.hasShip && curSet.port && selected.kind === 'settlement' && (target as { port?: boolean }).port;
				if (mode === 'ship' && !canShip) mode = S.society.hasHorse ? 'horse' : 'foot';
				const hrs = travelHours(curSet.x, curSet.y, tx, ty, mode, pace);
				const distTiles = Math.round(Math.hypot(tx - curSet.x, ty - curSet.y) * 64);
				const targetLayer = (target as { layer?: MapLayer }).layer;
				// no overland route to or from underground, sky and sea towns
				const transit = curSet.layer !== targetLayer || targetLayer === 'sky' || (targetLayer === 'deep' && (curSet.depth ?? 1) !== ((target as { depth?: number }).depth ?? 1));
				const goLabel = targetLayer === 'deep' ? 'Descend' : targetLayer === 'sky' ? 'Fly up' : targetLayer === 'sea' ? 'Dive down' : 'Return to the surface';
				info.append(
					h('div', { class: 'gold' }, `${target.name} — ${selected.kind === 'settlement' ? `${(target as { kind: string }).kind} · pop ${(target as { pop: number }).pop.toLocaleString()} · ${target.region}` : `Tier ${(target as { diff: number }).diff} ${(target as { theme: string }).theme} labyrinth · ${target.region ?? ''}`}`),
					h('div', { class: 'dim' }, transit ? `${LAYER_NAME[targetLayer ?? 'surface']} · about ${hrs}h of travel` : `Overland distance: ~${distTiles}m (~${hrs}h on foot) · No fast travel — journey directly through the 3D overworld!`),
					btn(S.pins?.some((p) => pinKey(p) === pinKey(selected!)) ? 'Unpin' : 'Pin & follow', () => {
						togglePin(selected!);
						save();
						hooks.refresh();
						ui.rerender(render);
					}),
					btn(transit ? goLabel : 'Set Waypoint & Walk On Foot', () => {
						const dest = selected!;
						if (!transit) S.waypoint = { kind: dest.kind, id: dest.id, name: target.name, x: tx, y: ty };
						ui.close();
						hooks.travelTo(dest, mode, pace);
					}),
				);
			}
		} else {
			info.append(h('div', { class: 'dim' }, zoomRegion == null ? 'Click an area to zoom in, or search by name.' : 'Click any settlement (square) or dungeon (red dot) to travel.'));
		}

		b.append(
			h('h2', null, `${S.world.name}${zoomRegion != null ? ` — ${realms ? realmNear(zoomRegion) : S.world.regions[zoomRegion]}` : ` (${realms ? `${realms.length} Realms` : `${S.world.regions.length} Regions`})`}`),
			h(
				'div',
				{ class: 'pills', style: 'margin-bottom:6px' },
				btn(realms ? 'World View' : 'Province View (44 Regions)', () => { zoomRegion = null; ui.rerender(render); }, zoomRegion == null),
				btn('Current Region', () => { zoomRegion = curSet.regionIdx ?? 0; ui.rerender(render); }),
				btn(curSet.layer === 'deep' ? 'Walk the Tunnels' : curSet.layer === 'sea' ? 'Walk the Sea Floor' : 'Walk into Seamless Wilderness', () => { ui.close(); hooks.walkWilderness(); }, curSet.layer === 'sky'),
			),
			h(
				'div',
				{ class: 'pills', style: layers.length > 1 ? 'margin-bottom:6px' : 'display:none' },
				...layers.map((l) => btn(LAYER_NAME[l], () => { layer = l; selected = null; ui.rerender(render); }, l === layer)),
			),
			h(
				'div',
				{ class: 'pills', style: layer === 'deep' && levels.length > 1 ? 'margin-bottom:6px' : 'display:none' },
				...levels.map((l) => btn(l.name, () => { depth = l.depth; selected = null; ui.rerender(render); }, l.depth === depth)),
			),
			searchIn,
			h('div', { style: 'height:6px' }),
			c,
			info,
			h(
				'div',
				{ class: 'foot' },
				btn('Pitch 3D Campfire Here', () => { ui.close(); hooks.pitchCampfire(); }),
				btn('Make Camp (Rest 8h)', () => { ui.close(); hooks.camp(); }),
				btn('Close', () => ui.close()),
			),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

export function automap() {
	ui.panel(
		(b) => {
			const c = h('canvas', { width: 640, height: 640, style: 'width:100%;max-width:640px;background:#000;display:block;margin:0 auto;image-rendering:pixelated' }) as HTMLCanvasElement;
			b.append(h('h2', null, 'Local Map'), c, h('div', { class: 'foot' }, btn('Province Map (O)', () => overworldMap()), btn('Close', () => ui.close())));
			hooks.drawMap(c);
		},
		{ onClose: () => hooks.resume() },
	);
}
