import { venturesScreen } from '../screens/ventures';
import { translate } from '../keys';
import { audio, prefs } from '../audio';
import { inferSwingDir } from '../combat';
import { openQuickWheel } from '../immersion';
import { maxHp } from '../player';
import { playerHasPassive } from '../relics';
import {
automap,
companionsScreen,
cookingScreen,inventory,
journal,
overworldMap,
pauseMenu,spellbook,worldHubScreen
} from '../screens';
import {
drinkCrimsonFlask,toggleTrickWeapon,
triggerDodge,
triggerParry
} from '../souls';
import { S } from '../state';
import { AMMO_LABEL, cycleStealthAmmo } from '../stealth';
import { ui } from '../ui';
import type { Game } from '../game';
const lazyStealthSandboxScreen = (...args: Parameters<typeof import('../expansion_screens').stealthSandboxScreen>) => void import('../expansion_screens').then((m) => m.stealthSandboxScreen(...args));
const lazyGenreArmoryScreen = (...args: Parameters<typeof import('../expansion_screens').genreArmoryScreen>) => void import('../expansion_screens').then((m) => m.genreArmoryScreen(...args));
const lazyCodexScreen = (...args: Parameters<typeof import('../expansion_screens').codexScreen>) => void import('../expansion_screens').then((m) => m.codexScreen(...args));
const lazySkillTreeScreen = (...args: Parameters<typeof import('../mega_screens').skillTreeScreen>) => void import('../mega_screens').then((m) => m.skillTreeScreen(...args));
const lazySandboxPlusScreen = (...args: Parameters<typeof import('../mega_screens').sandboxPlusScreen>) => void import('../mega_screens').then((m) => m.sandboxPlusScreen(...args));

export const inputMethods = {
	// ---------- input ----------
	bind(this: Game): void {
		window.addEventListener('keydown', (e) => {
			if (e.code === 'Escape' && this.photoMode) this.endPhoto();
			audio.init();
			if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
			if (e.code === 'F2') {
				e.preventDefault();
				if (this.mode === 'play') void import('../debug').then((m) => m.debugConsole(this));
				return;
			}
			if (e.code === 'Tab') e.preventDefault();
			const code = translate(e.code);
			if (!code) return;
			if (ui.open) {
				if (code === 'Escape' || code === 'KeyI' || code === 'KeyJ' || code === 'KeyM' || code === 'KeyK' || code === 'KeyO' || code === 'KeyV' || code === 'KeyP' || code === 'KeyH' || code === 'Tab') {
					ui.tryEscape();
				}
				return;
			}
			if (this.mode !== 'play' || this.dead) return;
			this.keys.add(code);
			if (e.repeat) return;
			switch (code) {
				case 'Backslash':
					this.perf.toggle();
					break;
				case 'Slash':
					ui.toggleKeyHelp();
					break;
				case 'KeyE':
					this.interact();
					break;
				case 'KeyC':
					this.sneak = !this.sneak;
					this.refreshHud();
					break;
				case 'KeyQ':
					this.blocking = true;
					this.refreshHud();
					break;
				case 'KeyR':
					this.fireBow();
					break;
				case 'KeyT':
					if (S.player.affliction === 'werewolf') this.toggleBeastForm();
					else {
						ui.log(toggleTrickWeapon(S.player), 'gold');
						this.refreshHud();
					}
					break;
				case 'KeyX':
					if (triggerDodge(S.souls)) {
						audio.sfx('dodge');
						const dx = -Math.sin(this.yaw) * 1.45;
						const dz = -Math.cos(this.yaw) * 1.45;
						if (!this.blocked(this.px + dx, this.pz, 0.3, this.py)) this.px += dx;
						if (!this.blocked(this.px, this.pz + dz, 0.3, this.py)) this.pz += dz;
						ui.log('Quickstep Dodge! (brief i-frames)', 'info');
					} else {
						ui.log('Not enough Stamina to dodge!', 'bad');
					}
					break;
				case 'KeyU':
					if (triggerParry(S.souls, playerHasPassive(S.player.eq, 'wardProc'))) {
						audio.sfx('parry');
						ui.log('Parry stance! (Time against an incoming blow to Stance-Break & Riposte)', 'gold');
					} else {
						ui.log('Not enough Stamina to parry!', 'bad');
					}
					break;
				case 'Digit3':
					ui.log(drinkCrimsonFlask(S.souls, S.player, maxHp(S.player)), 'good');
					audio.sfx('potion');
					this.refreshHud();
					break;
				case 'KeyY': {
					const na = cycleStealthAmmo(S.stealth);
					ui.log(`Stealth Ammo: ${AMMO_LABEL[na]}`, 'info');
					this.refreshHud();
					break;
				}
				case 'KeyZ':
					this.keys.clear();
					lazyStealthSandboxScreen(
						(pw) => this.castImmersivePower(pw),
						() => {
							if (S.stealth.carryingBody) {
								S.stealth.carryingBody.x = this.px;
								S.stealth.carryingBody.z = this.pz;
								S.stealth.carryingBody.hidden = S.stealth.lightGem < 32;
								ui.log(`Set down ${S.stealth.carryingBody.name} (${S.stealth.carryingBody.hidden ? 'hidden in shadow!' : 'in plain sight'}).`, 'info');
								S.stealth.carryingBody = null;
							}
						},
					);
					break;
				case 'KeyN':
					this.keys.clear();
					lazyCodexScreen('books');
					break;
				case 'KeyL':
					this.keys.clear();
					lazyGenreArmoryScreen((def) => this.enterCustomDungeon(def), () => this.refreshHud());
					break;
				case 'BracketLeft':
					S.stealth.lean = S.stealth.lean === -1 ? 0 : -1;
					break;
				case 'BracketRight':
					S.stealth.lean = S.stealth.lean === 1 ? 0 : 1;
					break;
				case 'Backquote':
				case 'AltLeft':
					this.keys.clear();
					openQuickWheel([
						{ label: 'Drink flask', key: '3', run: () => { ui.log(drinkCrimsonFlask(S.souls, S.player, maxHp(S.player)), 'good'); this.refreshHud(); } },
						{ label: 'Transform weapon', key: 'T', run: () => { ui.log(toggleTrickWeapon(S.player), 'gold'); this.refreshHud(); } },
						{ label: 'Stealth powers', key: 'Z', run: () => lazyStealthSandboxScreen((pw) => this.castImmersivePower(pw), () => {}) },
						{ label: 'Throw bomb', key: '8', run: () => this.throwBomb() },
						{ label: 'Set snare', key: '9', run: () => this.setSnare() },
						{ label: 'Skill trees', key: '4', run: () => lazySkillTreeScreen('vanguard', () => this.refreshHud()) },
						// the big, seldom used places sit one step further in
						{
							label: 'More…',
							key: '·',
							run: () =>
								openQuickWheel([
									{ label: 'Stronghold & empire', key: '5', run: () => this.openEmpireHub() },
									{ label: 'Planets & layers', key: '6', run: () => this.openCosmosHub() },
									{ label: 'World affairs', key: 'H', run: () => worldHubScreen() },
									{ label: 'Codex', key: 'N', run: () => lazyCodexScreen('books') },
									{ label: 'Armory & sectors', key: 'L', run: () => lazyGenreArmoryScreen((def) => this.enterCustomDungeon(def), () => this.refreshHud()) },
									{ label: 'Sandbox', key: '7', run: () => lazySandboxPlusScreen(() => this.refreshHud()) },
								]),
						},
					]);
					break;
				case 'Digit4':
					this.keys.clear();
					lazySkillTreeScreen('vanguard', () => this.refreshHud());
					break;
				case 'Digit5':
					this.keys.clear();
					this.openEmpireHub();
					break;
				case 'Digit6':
					this.keys.clear();
					this.openCosmosHub();
					break;
				case 'Digit7':
					this.keys.clear();
					lazySandboxPlusScreen(() => this.refreshHud());
					break;
				case 'Space':
					this.jump();
					break;
				case 'KeyF':
					this.cast();
					break;
				case 'Digit8':
					this.throwBomb();
					break;
				case 'Digit9':
					this.setSnare();
					break;
				case 'Digit1':
					this.quaff('heal');
					break;
				case 'Digit2':
					this.quaff('mana');
					break;
				case 'KeyI':
					this.keys.clear();
					inventory();
					break;
				case 'KeyJ':
					this.keys.clear();
					journal();
					break;
				case 'KeyK':
					this.keys.clear();
					spellbook();
					break;
				case 'KeyO':
					this.keys.clear();
					overworldMap();
					break;
				case 'KeyV':
					this.keys.clear();
					cookingScreen();
					break;
				case 'KeyP':
					this.keys.clear();
					companionsScreen();
					break;
				case 'Quote':
					this.keys.clear();
					venturesScreen(this);
					break;
				case 'Digit0':
					this.photo();
					break;
				case 'KeyH':
					this.keys.clear();
					worldHubScreen();
					break;
				case 'KeyG':
					this.forageOrFell();
					break;
				case 'Equal':
					this.zoomMap(-3);
					break;
				case 'Minus':
					this.zoomMap(3);
					break;
				case 'Comma':
					this.toggleBoat();
					break;
				case 'Semicolon':
					this.claimLand();
					break;
				case 'Period':
					this.toggleMount();
					break;
				case 'KeyB':
					this.tryTame();
					break;
				case 'KeyM':
				case 'Tab':
					this.keys.clear();
					automap();
					break;
			}
		});
		window.addEventListener('keyup', (e) => {
			const code = translate(e.code) ?? e.code;
			this.keys.delete(code);
			if (code === 'KeyQ') {
				this.blocking = false;
				this.refreshHud();
			}
		});
		window.addEventListener('blur', () => {
			this.keys.clear();
			this.blocking = false;
		});
		document.addEventListener('mousemove', (e) => {
			if (document.pointerLockElement !== this.canvas) return;
			const s = 0.0022 * prefs.sens;
			this.yaw -= e.movementX * s;
			const dy = prefs.invertY ? -e.movementY : e.movementY;
			this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - dy * s));
			// Track recent mouse motion for Daggerfall directional swings
			this.dragX = this.dragX * 0.5 + e.movementX;
			this.dragY = this.dragY * 0.5 + e.movementY;
		});
		document.addEventListener('mousedown', (e) => {
			audio.init();
			if (this.mode !== 'play' || ui.open || this.dead) return;
			if (document.pointerLockElement !== this.canvas) {
				this.lock();
				return;
			}
			if (e.button === 0) {
				this.mouseDown = true;
				this.lastSwingDir = inferSwingDir(this.dragX, this.dragY);
				this.attack(this.lastSwingDir);
			} else if (e.button === 2) {
				this.cast();
			}
		});
		document.addEventListener('mouseup', () => (this.mouseDown = false));
		document.addEventListener('contextmenu', (e) => e.preventDefault());
		document.addEventListener('pointerlockchange', () => {
			if (document.pointerLockElement === this.canvas) ui.hintClick(false);
			else {
				this.keys.clear();
				this.mouseDown = false;
				this.blocking = false;
				if (this.mode === 'play' && !ui.open && !this.dead) pauseMenu();
			}
		});
		document.addEventListener('pointerlockerror', () => ui.hintClick(true));
	},

	/** a pad can at least back out of whatever it opened */
	padInPanel(this: Game): void {
		const gp = navigator.getGamepads?.()?.[0];
		if (!gp) return;
		for (let i = 0; i < gp.buttons.length; i++) {
			const cur = !!gp.buttons[i]?.pressed;
			if (cur && !this.gpPrevButtons[i] && (i === 1 || i === 9)) ui.tryEscape();
			this.gpPrevButtons[i] = cur;
		}
	},

	pollGamepad(this: Game, dt: number): { ix: number; iz: number; run: boolean } {
		const gps = navigator.getGamepads?.();
		const gp = gps?.[0];
		if (!gp) return { ix: 0, iz: 0, run: false };
		const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
		const ix = dz(gp.axes[0] ?? 0);
		const iz = dz(gp.axes[1] ?? 0);
		const rx = dz(gp.axes[2] ?? 0);
		const ry = dz(gp.axes[3] ?? 0);
		if (rx) this.yaw -= rx * 2.6 * prefs.sens * dt;
		if (ry) this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - (prefs.invertY ? -ry : ry) * 1.8 * prefs.sens * dt));
		const pressed = (i: number) => {
			const cur = !!gp.buttons[i]?.pressed;
			const was = !!this.gpPrevButtons[i];
			this.gpPrevButtons[i] = cur;
			return cur && !was;
		};
		if (gp.buttons[7]?.pressed) this.attack('slash');
		if (pressed(6)) this.cast();
		if (pressed(0)) this.interact();
		if (pressed(1)) this.jump();
		if (pressed(2)) this.quaff('heal');
		if (pressed(3)) inventory();
		if (pressed(9)) pauseMenu();
		// the cross: ride, boat, claim land, forage
		if (pressed(12)) this.toggleMount();
		if (pressed(13)) this.toggleBoat();
		if (pressed(14)) this.claimLand();
		if (pressed(15)) this.forageOrFell();
		return { ix, iz, run: !!gp.buttons[10]?.pressed || !!gp.buttons[4]?.pressed };
	},
};
