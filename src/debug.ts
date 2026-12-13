import { venturesTabs } from './screens/ventures';
import { SKY_COUNT, skyAt } from './skies';
import { MEGA, type MegaKind } from './mega';
// F2: a debug console for jumping about and spawning things, and a smoke test that visits everything.
import { MONSTERS } from './monsters';
import { maxHp, maxMp } from './player';
import {
	alchemyScreen, automap, bankScreen, bestiaryScreen, companionsScreen, cookingScreen, craftingScreen,
	guild, heardScreen, houseScreen, inn, inventory, journal, keysScreen, magesGuild, marketScreen,
	noticeBoard, overworldMap, pauseMenu, petsScreen, savesScreen, shop, spellbook, templeScreen,
	thievesGuild, worldHubScreen,
} from './screens';
import { nightMarket } from './screens/holdings';
import { S, saveHooks } from './state';
import { h, ui } from './ui';
import type { Game } from './game';
import type { InteriorType } from './interior';

const INSIDES: InteriorType[] = ['inn', 'smith', 'alch', 'guild', 'mages', 'thieves', 'temple', 'bank', 'castle', 'library', 'house', 'playerHouse'];
const SPECIAL = ['sewer', 'sky', 'sea', 'ship', 'arena'] as const;

const HELP = [
	'town [name]           go to a settlement (no name: list them)',
	'wild [N|S|E|W]        step out of town',
	'dungeon [n] [floor]   enter dungeon n',
	'inside <type>         ' + INSIDES.join(' '),
	SPECIAL.join(' | '),
	'tp <x> <z>            move within this map',
	'where                 position and place',
	'spawn <type> [n]      monsters (spawn: list types)',
	'gold <n>   level <n>   hour <0-23>   heal',
	'smoke                 load every area and screen, report errors',
];

function special(game: Game, what: (typeof SPECIAL)[number]) {
	if (what === 'sewer') game.loadSewer();
	else if (what === 'sky') game.loadSkyworld();
	else if (what === 'sea') game.loadUnderwater();
	else if (what === 'ship') game.loadShipBoard();
	else game.loadArena();
}

function goTown(game: Game, id: string) {
	S.settlementId = id;
	game.loadTown();
}

/** runs one command, returning what to print */
export function debugRun(game: Game, line: string): string[] {
	const [cmd, a = '', b = ''] = line.trim().split(/\s+/);
	const p = S.player;
	const num = Number(a);
	if (cmd === 'town') {
		const list = S.world.settlements;
		const s = a ? list.find((x) => x.name.toLowerCase().startsWith(a.toLowerCase()) || x.id === a) : undefined;
		if (!s) return list.map((x) => `${x.name} (${x.kind}${x.layer ? ', ' + x.layer : ''})`);
		goTown(game, s.id);
		return [`in ${s.name}`];
	}
	if (cmd === 'wild') {
		const dir = a.toUpperCase();
		if (game.map.kind !== 'town') game.loadTown();
		game.enterWildernessFromTown(dir === 'S' || dir === 'E' || dir === 'W' ? dir : 'N');
		return ['outside'];
	}
	if (cmd === 'dungeon') {
		const d = S.world.dungeons[num || 0];
		if (!d) return [`0 to ${S.world.dungeons.length - 1}`];
		game.loadDungeon(d.id, Number(b) || 0, 'top');
		return [`in ${d.name}`];
	}
	if (cmd === 'inside') {
		const type = INSIDES.find((t) => t === a);
		if (!type) return [INSIDES.join(' ')];
		game.loadInterior(type);
		return [`in the ${type}`];
	}
	const sp = SPECIAL.find((x) => x === cmd);
	if (sp) {
		special(game, sp);
		return [sp];
	}
	if (cmd === 'tp') {
		if (!Number.isFinite(num) || !Number.isFinite(Number(b))) return ['tp <x> <z>'];
		game.px = Math.max(1, Math.min(game.map.w - 1, num));
		game.pz = Math.max(1, Math.min(game.map.h - 1, Number(b)));
		game.findFooting();
		return [`at ${game.px.toFixed(1)} ${game.pz.toFixed(1)}`];
	}
	if (cmd === 'where') return [`${game.locName()}: ${game.px.toFixed(1)} ${game.pz.toFixed(1)} on a ${game.map.w}x${game.map.h} ${game.map.kind}`];
	if (cmd === 'spawn') {
		if (!MONSTERS[a]) return [Object.keys(MONSTERS).join(' ')];
		const count = Math.max(1, Math.min(20, Number(b) || 1));
		const fx = game.px - Math.sin(game.yaw) * 4;
		const fz = game.pz - Math.cos(game.yaw) * 4;
		const theme = S.world.dungeons[0].theme;
		for (let i = 0; i < count; i++)
			game.spawnMonster({ i, kind: 'monster', type: a, level: p.lvl, x: Math.floor(fx + (i % 5) - 2), y: Math.floor(fz - Math.floor(i / 5)) }, `debug:${Date.now()}:${i}`, theme);
		return [`${count} ${a}`];
	}
	if (cmd === 'edit') return [game.editTile(a)];
	if (cmd === 'sky') {
		// `sky` steps to the next, `sky 40` jumps, `sky off` returns to the day's own
		game.view.skyPick = a === 'off' ? null : a && Number.isFinite(num) ? num : (game.view.skyPick ?? -1) + 1;
		const s = game.view.skyPick === null ? game.view.skyStyle : skyAt(game.view.skyPick);
		return [`sky ${game.view.skyPick ?? 'of the day'} of ${SKY_COUNT}: ${s?.name ?? 'none here'}`];
	}
	if (cmd === 'gold' && Number.isFinite(num)) {
		p.gold = Math.max(0, p.gold + num);
		game.refreshHud();
		return [`${p.gold} gold`];
	}
	if (cmd === 'level' && num >= 1) {
		p.lvl = Math.floor(num);
		p.hp = maxHp(p);
		game.refreshHud();
		return [`level ${p.lvl}`];
	}
	if (cmd === 'hour' && num >= 0 && num < 24) {
		S.clock = num * 60;
		return [`${num}:00`];
	}
	if (cmd === 'heal') {
		p.hp = maxHp(p);
		p.mp = maxMp(p);
		game.refreshHud();
		return ['healed'];
	}
	return HELP;
}

/**
 * Visits each kind of place and opens each panel, gathering every error thrown or logged.
 * Saving is switched off and stays off, so a reload brings back the game as it was.
 */
export async function smokeTest(game: Game, note: (line: string) => void = () => {}): Promise<{ steps: number; failures: string[] }> {
	saveHooks.muted = true;
	const failures: string[] = [];
	let step = 'start';
	let steps = 0;
	const fail = (what: unknown) => failures.push(`${step}: ${what instanceof Error ? what.message : String(what)}`);
	const onError = (e: ErrorEvent) => fail(e.error ?? e.message);
	const onReject = (e: PromiseRejectionEvent) => fail(e.reason);
	const consoleError = console.error;
	console.error = (...args: unknown[]) => {
		fail(args.join(' '));
		consoleError(...args);
	};
	window.addEventListener('error', onError);
	window.addEventListener('unhandledrejection', onReject);

	const run = async (name: string, act: () => void) => {
		step = name;
		steps++;
		note(name);
		try {
			ui.close();
			act();
			// a few frames of play, unhurt, so that whatever was loaded gets to move
			for (let i = 0; i < 10; i++) {
				S.player.hp = maxHp(S.player);
				game.update(0.05);
			}
		} catch (e) {
			fail(e);
		}
		await new Promise((r) => setTimeout(r, 30));
	};

	try {
		const home = S.settlementId;
		// one settlement of each sort
		const sorts = new Map(S.world.settlements.map((s) => [`${s.kind}/${s.layer ?? 'land'}`, s]));
		for (const [sort, s] of sorts) {
			await run(`town ${sort} ${s.name}`, () => goTown(game, s.id));
			await run(`wild ${sort}`, () => game.enterWildernessFromTown('N'));
		}
		await run('home', () => goTown(game, home));
		for (const type of INSIDES) await run(`inside ${type}`, () => game.loadInterior(type));
		for (const kind of Object.keys(MEGA) as MegaKind[]) await run(`great work ${kind}`, () => game.loadMega(kind));
		await run('great works signpost', () => game.chooseMega());
		for (const [name, open] of venturesTabs(game)) await run(name, open);
		const themes = new Map(S.world.dungeons.map((d) => [d.theme, d]));
		for (const [theme, d] of themes) await run(`dungeon ${theme}`, () => game.loadDungeon(d.id, 0, 'top'));
		for (const sp of SPECIAL) {
			await run('home', () => goTown(game, home));
			await run(sp, () => special(game, sp));
		}
		await run('home', () => goTown(game, home));
		await run('every monster', () => {
			for (const type of Object.keys(MONSTERS)) debugRun(game, `spawn ${type}`);
		});
		await run('home', () => goTown(game, home));
		const screens: Record<string, () => void> = {
			pack: () => inventory('pack'), skills: () => inventory('skills'), wagon: () => inventory('wagon'),
			spellbook, journal, overworldMap, automap, pauseMenu, cookingScreen, companionsScreen, craftingScreen,
			marketScreen, heardScreen, keysScreen, savesScreen, bestiaryScreen, petsScreen, noticeBoard,
			smith: () => shop('smith'), alch: () => shop('alch'), alchemyScreen, magesGuild, thievesGuild,
			templeScreen, bankScreen, houseScreen, inn, guild, nightMarket,
		};
		for (const tab of ['hunters', 'orgs', 'trade', 'limbs', 'sail', 'life', 'rifts'] as const) screens[`hub ${tab}`] = () => worldHubScreen(tab);
		for (const [name, open] of Object.entries(screens)) await run(`screen ${name}`, open);
		// the older hubs, loaded only when first opened
		const x = await import('./expansion_screens');
		const m = await import('./mega_screens');
		const none = () => {};
		const hubs: Record<string, () => void> = {
			library: () => x.libraryScreen(none), codex: () => x.codexScreen(), transit: () => x.transitScreen(none),
			grace: () => x.soulsGraceScreen(none, none, none), stealth: () => x.stealthSandboxScreen(none, none),
			armory: () => x.genreArmoryScreen(none, none), skillTree: () => m.skillTreeScreen(),
			stronghold: () => game.openEmpireHub(), cosmos: () => game.openCosmosHub(), sandbox: () => m.sandboxPlusScreen(none),
		};
		for (const [name, open] of Object.entries(hubs)) {
			await run(`hub screen ${name}`, open);
			await new Promise((r) => setTimeout(r, 200));
		}
		ui.close();
	} finally {
		console.error = consoleError;
		window.removeEventListener('error', onError);
		window.removeEventListener('unhandledrejection', onReject);
	}
	return { steps, failures: [...new Set(failures)] };
}

export function debugConsole(game: Game) {
	const out = h('pre', { style: 'white-space:pre-wrap;max-height:50vh;overflow:auto' }, HELP.join('\n'));
	const input = h('input', { type: 'text', spellcheck: 'false', autocomplete: 'off', style: 'width:100%' }) as HTMLInputElement;
	const print = (lines: string[]) => {
		out.textContent = lines.join('\n');
	};
	const show = () => ui.panel((body) => body.append(h('h2', {}, 'Debug console'), input, out));
	input.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' || e.code === 'F2') {
			e.preventDefault();
			ui.close();
			return;
		}
		if (e.key !== 'Enter' || !input.value.trim()) return;
		const line = input.value.trim();
		input.value = '';
		if (line === 'smoke') {
			void smokeTest(game).then(({ steps, failures }) => {
				print([`${steps} steps, ${failures.length} failures`, ...failures, '', 'Saving is now off. Reload the page to get your game back.']);
				show();
				input.focus();
			});
			return;
		}
		try {
			print(debugRun(game, line));
		} catch (err) {
			print([String(err)]);
		}
	});
	show();
	input.focus();
}
