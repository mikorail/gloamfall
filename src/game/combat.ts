import { SPEAKERS, foe, fullName } from '../persona';
import { addTrophy, estate, hardened, remains, scar } from '../estate';
import { recordDeed } from '../worldlife';
import { banded, bossLook, creatureLook, girthOf } from '../liveries';
import { part, partsFrom } from '../crafting';
import { damageBonus } from '../perks';
import { breakTaboo } from '../lawcraft';
import { bossSlain } from '../jobs';
import { audio } from '../audio';
import { maybeContractAffliction, swingModifiers } from '../combat';
import { ingredientForMonster } from '../cooking';
import { type EntDef } from '../dungeon';
import { triggerElementalReaction } from '../immersion';
import { randomLoot } from '../items';
import { augmentBonuses, damagePlayerLimb,entityScale,limbPenalty,strikeMonsterLimb } from '../limbs';
import { recordEcoKill } from '../living_world';
import { spellManaCost, spellSkill } from '../magic';
import { awardDeed, boost } from '../skilltree';
import { villain, villainMight } from '../saga';
import { curseMelee, sin } from '../faith';
import { BOSSES, MONSTERS } from '../monsters';
import { armorOf, critChance,effAttr,gainXp,hasTrait,maxHp,maxMp,weaponOf } from '../player';
import { folkKey, townCulture } from '../folk';
import { strainOf } from '../mutations_mon';
import { claimVaultLegendary, playerHasPassive } from '../relics';
import { RNG, hash } from '../rng';
import { deathScreen, drink } from '../screens';
import { ROLE_STATS, ROLE_TITLE, afterburn, guarded, mountedBonus, moveOf, ransomFor, roleOf, yields } from '../battle';
import { dailyPrize, today } from '../lairs';
import { FALL_TIME } from '../feel';
import { weaponSkill } from '../skills';
import {
applyRallyRegain,dropBloodstainOnDeath,
onShardbearerDefeated,
recordPlayerDamageForRally,
spendStamina
} from '../souls';
import { spriteTex } from '../sprites';
import { S, dstate,save } from '../state';
import { recordTakedown, type ImmersivePower } from '../stealth';
import { T, isSolid,type SwingDir,type Theme,type Element } from '../types';
import { ui } from '../ui';
import { ARENA_RANKS } from '../underworld';
import { Monster, Proj,R_MON } from './shared';
import type { Game } from '../game';

export const combatMethods = {
	spawnMonster(this: Game, e: EntDef, key: string, theme: Theme, scaleOverride?: number): void {
		const isNms = !!e.type?.startsWith('nms:');
		const md = isNms ? MONSTERS.orc : (MONSTERS[e.type!] ?? MONSTERS.goblin);
		const boss = !!e.boss;
		// toughness and blows grow faster than reward, to keep pace with better gear
		const sc = 1 + 0.1 * e.level;
		const tough = 1 + 0.18 * e.level;
		const hits = 1 + 0.15 * e.level;
		let hp = Math.round(md.hp * tough * (boss ? 3 : e.elite ? 2.2 : 1) * boost.ngHp());
		// bosses and named foes keep their own look; the rest are this world's strain of the species
		const strain = boss || e.bossName ? null : strainOf(S.world.seed, md.id, key, S.day);
		if (strain) hp = Math.max(1, Math.round(hp * strain.hp));
		const role = boss || e.elite || this.map.kind === 'arena' ? null : roleOf(md.id, key);
		const as = role ? ROLE_STATS[role] : { hp: 1, dmg: 1, speed: 1, size: 1 };
		hp = Math.max(1, Math.round(hp * as.hp));
		const size = (scaleOverride ?? entityScale(hash(key, e.type ?? md.id), md.size, boss, false)) * (strain?.size ?? 1) * (e.elite ? 1.25 : 1) * as.size;
		// in an imported world outlaws are its own people gone bad, sometimes badly changed
		const outlaw = md.id === 'bandit' && !boss && S.world.importedFrom ? folkKey(townCulture(hash(key, S.day)), 'bandit', hash(key, 'outlaw', S.day)) : null;
		// each one of a kind has its own painting and colours
		// a band shares its colours across a dungeon, or across a stretch of open country
		const band = !banded(md.id) ? undefined : this.map.kind === 'wilderness' && this.wild ? `wild:${Math.floor((this.wild.ox + e.x) / 128)},${Math.floor((this.wild.oz + e.y) / 128)}` : S.loc.kind === 'dungeon' ? `dg:${S.loc.id}` : `town:${S.loc.settlementId ?? ''}`;
		// the last chapter's master is the world's own foe, and any chapter's has grown if left alone
		const story = boss && S.loc.kind === 'dungeon' ? S.quests.find((q) => q.kind === 'main' && !q.done && q.dungeon === (S.loc as { id: string }).id) : undefined;
		if (story) hp = Math.round(hp * villainMight());
		const painted = boss ? bossLook(e.bossName ?? '', S.loc.kind === 'dungeon' ? theme : null, hash(key)) : null;
		const own = painted ?? (isNms ? e.type! : creatureLook(md.id, hash(key, S.world.seed, S.day), { band, theme: S.loc.kind === 'dungeon' ? theme : undefined, hd: boss }));
		const drawn = outlaw ? outlaw.name : strain && strain.form >= 0 && !md.id.includes('mimic') ? `mv:${strain.form}:${own}` : own;
		// a shield-bearer carries one where the painting allows
		const art = role === 'shield' && drawn.startsWith('art:') && !/[.:]s[12]\b/.test(drawn) ? (drawn.split(':').length > 3 ? `${drawn}.s1` : `${drawn}:s1`) : drawn;
		const label = (role ? `${ROLE_TITLE[role]} ` : '') + ((story?.mainAct === 5 ? villain().replace(/^the /, 'The ') : e.bossName) ?? (boss ? BOSSES[theme].name : strain?.prefix ? `${strain.prefix} ${md.name}` : md.name));
		// those who can think are somebody; named great ones already are
		const person = !boss && SPEAKERS.has(md.id) ? fullName(`${S.world.seed}:${key}`) : undefined;
		const sprite = this.view.sprite(art, size);
		if (strain && !outlaw) this.view.hueShift(sprite, strain.hue);
		const ey = e.elev ?? this.elevAt(e.x + 0.5, e.y + 0.5);
		this.monsters.push({
			key,
			type: md.id,
			role,
			person,
			level: e.level,
			name: person ? `${person} the ${label}` : label,
			x: e.x + 0.5,
			y: ey,
			z: e.y + 0.5,
			hp,
			maxHp: hp,
			dmg: [Math.round(md.dmg[0] * as.dmg * hits * (boss ? 1.3 : 1) * (strain?.dmg ?? 1) * boost.ngDmg() * (story ? villainMight() : 1)), Math.round(md.dmg[1] * as.dmg * hits * (boss ? 1.3 : 1) * (strain?.dmg ?? 1) * boost.ngDmg() * (story ? villainMight() : 1))],
			speed: md.speed * (boss ? 0.9 : 1) * (strain?.speed ?? 1) * as.speed,
			xp: Math.round(md.xp * sc * (boss ? 4 : e.elite ? 2.5 : 1) * (strain?.xp ?? 1) * boost.ngXp()),
			boss,
			chasing: false,
			art,
			wounds: 0,
			pacified: false,
			bleed: 0,
			flyH: md.flying ? 1.55 : 0,
			pulse: 0,
			cd: 0.5,
			flash: 0,
			size,
			girth: boss ? { wide: 1, tall: 1 } : girthOf(`${key}:${md.id}`),
			sprite,
			phase: Math.random() * 6,
		});
	},

	spawnChest(this: Game, x: number, y: number, z: number, key: string, level: number, opened: boolean, seed: number, relicQuest?: string, locked = false): void {
		const sprite = this.view.sprite(opened ? 'chest_open' : 'chest', 0.55);
		sprite.position.set(x, y + 0.27, z);
		this.chests.push({ key, x, y, z, opened, locked, level, relicQuest, sprite, seed });
	},

	quaff(this: Game, kind: 'heal' | 'mana'): void {
		const it = S.player.inv.find((i) => i.kind === 'potion' && (kind === 'heal' ? i.heal : i.mana));
		if (!it) return ui.log(`You have no ${kind} potions.`, 'bad');
		drink(it);
	},

	spawnFloat(this: Game, wx: number, wy: number, wz: number, text: string, cls = ''): void {
		const pr = this.view.project(wx, wy, wz);
		if (pr.visible) ui.floatNum(text, pr.x, pr.y, cls);
	},

	fireBow(this: Game): void {
		const p = S.player;
		if (this.atkCd > 0 || this.dead) return;
		const bow = p.eq.ranged;
		if (!bow) return ui.log('Equip a Bow or Genre Firearm in your Ranged slot first (or press [L] for Multi-Genre Armory).', 'bad');
		if (bow.firearm) {
			if (bow.jammed) {
				bow.jammed = false;
				this.atkCd = 0.75;
				ui.log(`Cleared jam on ${bow.name}!`, 'info');
				return;
			}
			if ((bow.mag ?? 0) <= 0) {
				bow.mag = bow.magSize ?? 6;
				this.atkCd = 0.9;
				audio.sfx('lock');
				ui.log(`Reloaded ${bow.name} (${bow.mag}/${bow.magSize}).`, 'info');
				return;
			}
			bow.mag = (bow.mag ?? 1) - 1;
			if (Math.random() < boost.jam()) {
				bow.jammed = true;
				ui.log(`${bow.name} jammed! Press [R] again to clear.`, 'bad');
				return;
			}
			audio.sfx('gunshot');
		} else {
			if (p.arrows <= 0) return ui.log('Out of arrows! Buy more at the Smithy.', 'bad');
			p.arrows--;
			audio.sfx('swing');
		}
		this.atkCd = bow.speed ?? 0.7;
		const sk = p.skills?.archery ?? 10;
		const burstMult = bow.burst && bow.burst > 1 ? 1 + (bow.burst - 1) * 0.25 : 1;
		const dmg = Math.round((bow.dmg![0] + Math.random() * (bow.dmg![1] - bow.dmg![0])) * (1 + sk * 0.012) * burstMult * boost.ranged()) + (bow.enchant?.bonusDmg ?? 0);
		const fx = -Math.sin(this.yaw) * Math.cos(this.pitch);
		const fy = Math.sin(this.pitch);
		const fz = -Math.cos(this.yaw) * Math.cos(this.pitch);
		const sprite = this.view.sprite(bow.firearm ? 'fireball' : 'frostbolt', 0.25);
		this.projs.push({
			x: this.px + fx * 0.3,
			y: this.py + 0.45,
			z: this.pz + fz * 0.3,
			vx: fx * (bow.firearm ? 22 : 15),
			vy: fy * (bow.firearm ? 22 : 15),
			vz: fz * (bow.firearm ? 22 : 15),
			life: 1.6,
			dmg,
			element: bow.enchant?.element ?? 'arcane',
			area: S.stealth.ammo === 'flashbomb',
			drain: false,
			arrow: true,
			specialAmmo: bow.firearm ? 'standard' : S.stealth.ammo,
			sprite,
		});
		this.grantSkill('archery', 1);
		this.refreshHud();
	},

	attack(this: Game, dir: SwingDir = 'slash'): void {
		if (this.atkCd > 0 || this.dead) return;
		if (!spendStamina(S.souls, dir === 'chop' ? 18 : 12)) {
			ui.log('Low Stamina! Pause a moment to recover.', 'bad');
			return;
		}
		// steel drawn under a town roof offends some peoples
		if (this.inside) {
			const rebuke = breakTaboo('draw_weapon_indoors');
			if (rebuke) ui.log(rebuke, 'bad');
		}
		const p = S.player;
		const baseW = weaponOf(p);
		const w = baseW.trickActive && baseW.trickForm ? { ...baseW, ...baseW.trickForm } : baseW;
		const mods = swingModifiers(dir);
		const saddle = mountedBonus(!!S.mount, (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && this.moving);
		const wt = p.eq.weapon && !p.beastForm ? w.wtype : undefined;
		const arc = moveOf(wt, dir, 1, false).arc;
		this.atkCd = w.speed! * boost.swingTime();
		ui.swing(w.wtype, dir);
		audio.sfx('swing');
		const fx = -Math.sin(this.yaw);
		const fz = -Math.cos(this.yaw);
		let best: Monster | null = null;
		let bestD = 99;
		for (const m of this.monsters) {
			const dx = m.x - this.px;
			const dz = m.z - this.pz;
			const d = Math.hypot(dx, dz);
			if (d > w.reach! + 0.35 + saddle.reach || d < 0.01 || Math.abs(m.y - this.py) > 1.3) continue;
			const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
			if (ang > arc || d >= bestD) continue;
			best = m;
			bestD = d;
		}
		if (!best) {
			// Destroyable wooden doors vs Indestructible reinforced doors!
			const tx = Math.floor(this.px + fx * 1.2);
			const tz = Math.floor(this.pz + fz * 1.2);
			const dIdx = tz * this.map.w + tx;
			const dtile = this.tileAt(tx, tz);
			if (dtile === T.REINFORCED_DOOR) {
				audio.sfx('lock');
				ui.log('CLANG! Indestructible runed steel door — pick the lock or cast Open Lock!', 'bad');
			} else if (dtile === T.CRATE) {
				// Milestone #45: Smashable 3D Props & hidden loot!
				this.map.t[dIdx] = T.FLOOR;
				audio.sfx('hit');
				const coins = 3 + Math.floor(Math.random() * 14);
				S.player.gold += coins;
				this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
				ui.log(`You smash the wooden crate to splinters! Found ${coins}g inside.`, 'gold');
				this.refreshHud();
			} else if (dtile === T.DOOR || dtile === T.LOCKED_DOOR) {
				const rem = (this.doorHp.get(dIdx) ?? 18) - Math.max(4, w.dmg![1]);
				audio.sfx('hit');
				if (rem <= 0) {
					this.doorHp.delete(dIdx);
					this.unlockTile(dIdx);
					ui.log('You splinter the wooden door apart!', 'good');
				} else {
					this.doorHp.set(dIdx, rem);
					ui.log(`You hack the wooden door (${rem} HP left).`, 'info');
				}
			}
			return;
		}
		const unarmed = !p.eq.weapon || p.beastForm;
		const skId = weaponSkill(w.wtype, unarmed);
		const sk = p.skills?.[skId] ?? 10;
		const chance = Math.min(0.97, 0.68 + effAttr(p, 'agi') * 0.008 + sk * 0.003 + mods.hitMod);
		if (Math.random() > chance) {
			audio.sfx('miss');
			this.spawnFloat(best.x, best.y + best.size, best.z, 'MISS', 'dim');
			return ui.log(`Your ${mods.label} misses the ${best.name}.`, '');
		}
		const aug = augmentBonuses(S.limbs);
		const lpen = limbPenalty(S.limbs, p);
		const strBonus = Math.floor((effAttr(p, 'str') + this.buffPower('str')) / 4) + aug.dmg + S.lifeSim.murim.realm * 3;
		let dmg = Math.max(1, Math.round((w.dmg![0] + Math.floor(Math.random() * (w.dmg![1] - w.dmg![0] + 1)) + strBonus + Math.floor(sk / 12)) * mods.dmgMod * lpen.dmgMult * this.hurtArm()));
		if (w.enchant?.bonusDmg) dmg += w.enchant.bonusDmg;
		if ((hasTrait(p, 'undeadSlayer') || playerHasPassive(p.eq, 'undeadBane')) && MONSTERS[best.type]?.undead) dmg = Math.round(dmg * 1.45);
		const move = moveOf(wt, dir, best.hp / best.maxHp, this.sneak && !best.chasing);
		dmg = Math.round(dmg * move.dmg * saddle.dmg);
		if (move.note) ui.log(`${move.note}!`, 'gold');
		// Milestone #23: Poise / Stance-Break & Riposte / Visceral
		const poiseDmg = (dir === 'chop' ? 26 : 14) * (S.souls.covenant === 'hollowWatch' ? 1.25 : 1) * boost.poise() * move.poise;
		best.maxPoise ??= best.boss ? 90 : 40;
		best.poise = (best.poise ?? best.maxPoise) - poiseDmg;
		if ((best.staggered ?? 0) > 0) {
			dmg = Math.round(dmg * 2.2);
			best.staggered = 0;
			best.poise = best.maxPoise;
			this.spawnFloat(best.x, best.y + best.size + 0.4, best.z, 'RIPOSTE!', 'gold');
			ui.log(`VISCERAL RIPOSTE on staggered ${best.name}!`, 'gold');
		} else if (best.poise <= 0) {
			best.staggered = 3.2;
			best.poise = best.maxPoise;
			this.spawnFloat(best.x, best.y + best.size + 0.35, best.z, 'STANCE BROKEN!', 'gold');
			ui.log(`${best.name}’s posture shatters! Strike now for a Riposte!`, 'gold');
		}
		// Milestone #23: Bloodborne Rally (Regain) health recovery on aggressive hits
		const rallyHeal = applyRallyRegain(S.souls, p, maxHp(p), dmg, playerHasPassive(p.eq, 'bloodRally'));
		if (rallyHeal > 0) ui.log(`Blood Rally: regained +${rallyHeal} HP!`, 'good');
		const sneakBonus = this.sneak && !best.chasing;
		const crit = sneakBonus || Math.random() < critChance(p) + aug.crit;
		if (sneakBonus) {
			const bs = p.skills?.backstabbing ?? 10;
			dmg = Math.round(dmg * (2 + bs * 0.02) * boost.backstab());
			if (boost.has('sha_k')) p.mp = Math.min(maxMp(p), p.mp + 10);
			if (boost.activeRune() === 'backstab_blink') p.mp = Math.min(maxMp(p), p.mp + 15 * boost.rune());
			this.grantSkill('backstabbing', 3);
		} else if (crit) {
			dmg *= 2;
			this.grantSkill('critical', 2);
		}
		// Limb damage & dismemberment (+ wing-crippling for flying monsters & poison coating)!
		if (S.underworld.poisonCharges > 0) {
			S.underworld.poisonCharges--;
			best.bleed += 5;
			dmg += 4;
		}
		// where you look is where the blow lands
		const lHit = strikeMonsterLimb(dir, crit, this.pitch > 0.18 ? 'head' : this.pitch < -0.22 ? 'leg' : undefined);
		if (lHit.part === 'head') {
			dmg = Math.round(dmg * 1.3);
			if (crit) best.staggered = Math.max(best.staggered ?? 0, 1.2);
		}
		// a leg or arm once maimed stays so, and shows it
		if ((crit || this.pitch < -0.22 || this.pitch > 0.18) && !lHit.severed && lHit.part !== 'torso' && !best.maimed?.includes(lHit.part) && Math.random() < 0.35) {
			(best.maimed ??= []).push(lHit.part);
			if (lHit.part === 'leg') best.speed *= 0.65;
			if (lHit.part === 'arm') best.dmg = [Math.max(1, Math.round(best.dmg[0] * 0.75)), Math.max(2, Math.round(best.dmg[1] * 0.75))];
			this.spawnFloat(best.x, best.y + best.size + 0.2, best.z, `${lHit.part.toUpperCase()} MAIMED`, 'bad');
		}
		if (lHit.severed) (best.maimed ??= []).push(lHit.part);
		dmg = Math.round(dmg * damageBonus(skId) * boost.melee() * curseMelee());
		if (lHit.severed) {
			best.dmg = [Math.max(1, Math.round(best.dmg[0] * lHit.dmgMult)), Math.max(2, Math.round(best.dmg[1] * lHit.dmgMult))];
			best.speed *= lHit.speedMult;
			best.bleed += lHit.bleed;
			if (best.flyH > 0) {
				best.flyH = 0;
				this.spawnFloat(best.x, best.y + best.size + 0.3, best.z, 'WING CRIPPLED!', 'bad');
				ui.log(`You cripple the ${best.name}’s wings, grounding it!`, 'gold');
			} else {
				this.spawnFloat(best.x, best.y + best.size + 0.25, best.z, `${lHit.part.toUpperCase()} SEVERED!`, 'bad');
				ui.log(`You sever the ${best.name}’s ${lHit.part}! (bleeding, weakened)`, 'gold');
			}
		} else if (lHit.bleed > 0) {
			best.bleed += lHit.bleed;
		}
		this.grantSkill(skId, 1);
		if (w.enchant?.vampiric || p.affliction === 'vampire') {
			const drain = (w.enchant?.vampiric ?? 0) + (p.affliction === 'vampire' ? 2 : 0);
			p.hp = Math.min(maxHp(p), p.hp + drain);
		}
		audio.sfx(crit ? 'crit' : 'hit');
		this.spawnFloat(best.x, best.y + best.size * 0.9, best.z, crit ? `${dmg}!` : String(dmg), crit ? 'crit' : '');
		ui.log(`${mods.label}: you ${sneakBonus ? 'BACKSTAB ' : crit ? 'CRITICALLY ' : ''}hit ${best.name} for ${dmg}.`, crit ? 'gold' : '');
		const kx = best.x + (best.x - this.px) * move.knock;
		const kz = best.z + (best.z - this.pz) * move.knock;
		if (!this.blocked(kx, kz, R_MON, best.y)) {
			best.x = kx;
			best.z = kz;
		}
		best.pacified = false;
		best.bleed += move.bleed;
		if (move.mana) p.mp = Math.min(maxMp(p), p.mp + move.mana);
		if (best.role === 'shield' && !sneakBonus && (best.staggered ?? 0) <= 0) {
			if (move.breaksShield) {
				best.role = null;
				best.name = best.name.replace(`${ROLE_TITLE.shield} `, '');
				this.spawnFloat(best.x, best.y + best.size + 0.5, best.z, 'SHIELD BROKEN', 'gold');
			} else {
				dmg = guarded(dmg);
				audio.sfx('parry');
				ui.log(`The ${best.name} takes it on the shield. A mace, an axe chop or a broken stance gets past.`, 'info');
			}
		}
		this.hurtMonster(best, dmg);
		if (move.sweep) {
			const other = this.monsters.find((m) => {
				if (m === best) return false;
				const d = Math.hypot(m.x - this.px, m.z - this.pz);
				return d < w.reach! + 0.35 + saddle.reach && d > 0.01 && Math.acos(Math.max(-1, Math.min(1, ((m.x - this.px) * fx + (m.z - this.pz) * fz) / d))) < 1.2;
			});
			if (other) {
				const swept = Math.max(1, Math.round(dmg * move.sweep));
				this.spawnFloat(other.x, other.y + other.size, other.z, String(swept), '');
				this.hurtMonster(other, swept);
			}
		}
	},

	cast(this: Game): void {
		const p = S.player;
		if (this.spellCd > 0 || this.dead) return;
		const sp = p.spells?.find((s) => s.id === p.activeSpell) ?? p.spells?.[0];
		if (!sp) return ui.log('No spell selected.', 'bad');
		const cost = spellManaCost(sp, p);
		if (p.mp < cost) return ui.log(`Not enough mana (${cost} MP needed).`, 'bad');
		p.mp -= cost;
		this.spellCd = 0.55;
		this.spellSurge(sp);
		audio.sfx('cast');
		this.grantSkill(spellSkill(sp), 2);

		const sk = p.skills?.[spellSkill(sp)] ?? 10;
		const scale = (1 + effAttr(p, 'int') * 0.04 + sk * 0.01) * (sp.effect === 'shield' || sp.effect === 'heal' ? 1 : boost.spell());
		const fx = -Math.sin(this.yaw) * Math.cos(this.pitch);
		const fy = Math.sin(this.pitch);
		const fz = -Math.cos(this.yaw) * Math.cos(this.pitch);

		if (sp.effect === 'heal') {
			const amt = Math.round(sp.power * scale);
			p.hp = Math.min(maxHp(p), p.hp + amt);
			ui.log(`${sp.name} restores ${amt} HP.`, 'good');
			this.refreshHud();
			return;
		}
		if (sp.effect === 'cure') {
			p.affliction = 'none';
			p.beastForm = false;
			ui.log('Disease and dark curses are cleansed from your blood.', 'good');
			this.refreshHud();
			return;
		}
		if (sp.effect === 'pacify') {
			let n = 0;
			for (const m of this.monsters) {
				if (Math.hypot(m.x - this.px, m.z - this.pz) < 6 && !m.boss) {
					m.chasing = false;
					m.pacified = true;
					n++;
				}
			}
			ui.log(n ? `Calmed ${n} nearby foe(s).` : 'No foes calmed.', 'info');
			return;
		}
		if (sp.effect === 'shield' || sp.effect === 'invis' || sp.effect === 'light' || sp.effect === 'levitate' || sp.effect === 'waterBreath') {
			this.addBuff(sp.effect, Math.round(sp.power * (sp.effect === 'shield' ? scale : 1)), Math.max(20, sp.duration));
			ui.log(`Cast ${sp.name} (${sp.duration || 35}s).`, 'info');
			this.refreshHud();
			return;
		}
		if (sp.effect === 'mark') {
			S.mark =
				S.loc.kind === 'dungeon'
					? { kind: 'dungeon', dungeonId: S.loc.id, floor: S.loc.floor, x: this.px, z: this.pz }
					: { kind: 'town', settlementId: S.settlementId, x: this.px, z: this.pz };
			save();
			ui.log('Arcane anchor marked at this location.', 'info');
			return;
		}
		if (sp.effect === 'recall') {
			if (!S.mark) return ui.log('No Mark anchor set.', 'bad');
			if (S.mark.kind === 'town') {
				S.settlementId = S.mark.settlementId ?? S.settlementId;
				this.loadTown();
			} else {
				this.loadDungeon(S.mark.dungeonId!, S.mark.floor ?? 0, 'top');
			}
			this.px = S.mark.x;
			this.pz = S.mark.z;
			this.py = this.elevAt(this.px, this.pz);
			ui.log('Recalled to your marked anchor!', 'good');
			return;
		}
		if (sp.effect === 'unlock') {
			const tx = Math.floor(this.px + -Math.sin(this.yaw) * 1.25);
			const ty = Math.floor(this.pz + -Math.cos(this.yaw) * 1.25);
			const idx = ty * this.map.w + tx;
			if (this.map.t[idx] === T.LOCKED_DOOR) {
				this.unlockTile(idx);
				ui.log('Your spell springs the door lock open!', 'good');
				return;
			}
			for (const c of this.chests) {
				if (c.locked && Math.hypot(c.x - this.px, c.z - this.pz) < 2.2) {
					c.locked = false;
					ui.log('Your spell unlocks the chest!', 'good');
					return;
				}
			}
			ui.log('No lock in range.', 'info');
			return;
		}

		const dmg = Math.round(sp.power * scale * (0.85 + Math.random() * 0.3));
		if (sp.target === 'touch') {
			let hit = false;
			for (const m of this.monsters.slice()) {
				if (Math.hypot(m.x - this.px, m.z - this.pz) < 2.3) {
					this.spawnFloat(m.x, m.y + m.size, m.z, String(dmg), 'info');
					ui.log(`${sp.name} strikes ${m.name} for ${dmg}.`, 'info');
					if (sp.effect === 'drain') p.hp = Math.min(maxHp(p), p.hp + Math.ceil(dmg * 0.5));
					this.hurtMonster(m, this.afflict(m, sp.element, dmg));
					hit = true;
				}
			}
			if (!hit) ui.log(`${sp.name} crackles harmlessly.`, 'dim');
			return;
		}

		const sprName = sp.element === 'frost' ? 'frostbolt' : sp.element === 'shock' || sp.element === 'arcane' ? 'shockbolt' : 'fireball';
		const sprite = this.view.sprite(sprName, 0.5);
		this.projs.push({
			x: this.px + fx * 0.3,
			y: this.py + 0.45,
			z: this.pz + fz * 0.3,
			vx: fx * 9,
			vy: fy * 9,
			vz: fz * 9,
			life: 2.2,
			dmg,
			element: sp.element,
			area: sp.target === 'area',
			drain: sp.effect === 'drain',
			sprite,
		});
	},

	explode(this: Game, x: number, y: number, z: number, pr: Proj): void {
		// Milestone #24: Thief/Dishonored Special Stealth Arrows & Gadgets
		if (pr.specialAmmo && pr.specialAmmo !== 'standard') {
			const tx = Math.floor(x);
			const tz = Math.floor(z);
			if (pr.specialAmmo === 'water') {
				for (let dy = -2; dy <= 2; dy++) {
					for (let dx = -2; dx <= 2; dx++) {
						const gx = tx + dx;
						const gz = tz + dy;
						if (this.tileAt(gx, gz) === T.TORCH) S.stealth.extinguished[`${gx},${gz}`] = true;
					}
				}
				this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
				ui.log('Water Arrow splashes — nearby torches extinguished!', 'info');
				return;
			}
			if (pr.specialAmmo === 'moss' && tx > 0 && tz > 0 && tx < this.map.w - 1 && tz < this.map.h - 1) {
				S.stealth.mossTiles[`${tx},${tz}`] = true;
				if (!isSolid(this.map.t[tz * this.map.w + tx])) this.map.t[tz * this.map.w + tx] = T.MOSS;
				this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
				ui.log('Moss Arrow cushions the floor — footsteps silenced here!', 'good');
				return;
			}
			if (pr.specialAmmo === 'rope' && tx > 0 && tz > 0 && tx < this.map.w - 1 && tz < this.map.h - 1) {
				if (!isSolid(this.map.t[tz * this.map.w + tx])) this.map.t[tz * this.map.w + tx] = T.ROPE;
				this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
				ui.log('Rope Arrow anchored! Climb it with [E].', 'good');
				return;
			}
			if (pr.specialAmmo === 'noisemaker') {
				S.stealth.lastNoisePos = { x, z, radius: 12 };
				for (const m of this.monsters) {
					if (Math.hypot(m.x - x, m.z - z) < 12) {
						m.awareness = 'investigating';
						m.chasing = false;
					}
				}
				ui.log('Noisemaker clatters! Nearby guards turn to investigate.', 'info');
				return;
			}
			if (pr.specialAmmo === 'sleepDart') {
				for (const m of this.monsters) {
					if (Math.hypot(m.x - x, m.z - z) < 1.4 && !m.boss) {
						m.sleeping = 25;
						m.chasing = false;
						m.pacified = true;
						recordTakedown(S.stealth, false, m.name, m.x, m.z);
						ui.log(`Sleep Dart drops ${m.name} silently (Non-Lethal, Low Chaos)!`, 'good');
						return;
					}
				}
			}
			if (pr.specialAmmo === 'flashbomb') {
				for (const m of this.monsters) {
					if (Math.hypot(m.x - x, m.z - z) < 4.5) {
						m.staggered = 4.0;
						m.chasing = false;
					}
				}
				ui.log('FLASHBOMB! Nearby foes blinded & staggered!', 'gold');
				return;
			}
		}
		audio.sfx(pr.arrow ? 'hit' : 'boom');
		// Milestone #25: Elemental Surface Reactions (Oil+Fire, Water+Shock, Water+Frost->Ice)
		const rxn = triggerElementalReaction(this.map, S.immersion, x, z, pr.element);
		if (rxn.msg) {
			ui.log(rxn.msg, 'gold');
			pr.dmg += rxn.bonusDmg;
			if (rxn.mapChanged) this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
		}
		if (!pr.arrow) {
			const sprite = this.view.sprite('boom', 0.6);
			sprite.position.set(x, y, z);
			this.fx.push({ sprite, life: 0.35, max: 0.35 });
		}
		const splash = !!pr.arrow && !pr.area && boost.has('mrk_k');
		const rad = pr.area || splash ? 1.9 : 0.9;
		for (const m of this.monsters.slice()) {
			const d = Math.hypot(m.x - x, m.z - z);
			if (d < rad && Math.abs(m.y - y) < 1.5) {
				const dd = Math.max(1, Math.round(pr.dmg * (pr.area ? 1 - d / 3.2 : splash && d >= 0.9 ? 0.5 : 1)));
				this.spawnFloat(m.x, m.y + m.size, m.z, String(dd), pr.arrow ? '' : 'info');
				ui.log(`${pr.arrow ? 'Arrow' : 'Spell'} hits ${m.name} for ${dd}.`, 'info');
				if (pr.drain) S.player.hp = Math.min(maxHp(S.player), S.player.hp + Math.ceil(dd * 0.45));
				const timed = pr.arrow && m.role === 'shield' && (m.staggered ?? 0) <= 0 && !pr.area ? guarded(dd) : dd;
				if (rxn.stun) m.staggered = Math.max(m.staggered ?? 0, 2);
				this.hurtMonster(m, this.afflict(m, pr.element, timed));
			}
		}
	},

	/** what the element leaves behind; returns the damage as the footing alters it */
	afflict(this: Game, m: Monster, element: Element, dmg: number): number {
		const foot = this.tileAt(m.x, m.z);
		const a = afterburn(element, (foot === T.WATER || foot === T.KELP) && m.flyH <= 0);
		if (a.burn) m.burn = a.burn;
		if (a.chill) m.chill = a.chill;
		if (a.stun) m.staggered = Math.max(m.staggered ?? 0, a.stun);
		if (a.word) this.spawnFloat(m.x, m.y + m.size + 0.3, m.z, a.word, 'info');
		return Math.max(1, Math.round(dmg * a.mult));
	},

	hurtMonster(this: Game, m: Monster, dmg: number): void {
		m.hp -= dmg;
		// bone chips, spirit leaks, splinters or blood, as suits the creature
		const gore = /skeleton|lich/.test(m.type) ? '6c6450' : /wraith|void|cosmic/.test(m.type) ? '50e0ff' : /mimic|gargoyle|golem|construct|cyber|steam/.test(m.type) ? '2c1c10' : /spider|slime|bio/.test(m.type) ? '70d830' : 'b01818';
		this.view.fx3d.emit('spark', m.x, m.y + m.size * 0.55, m.z, parseInt(gore, 16), Math.min(14, 4 + (dmg >> 2)));
		const stage = m.hp <= 0 ? 0 : m.hp < m.maxHp * 0.34 ? 2 : m.hp < m.maxHp * 0.7 ? 1 : 0;
		if (stage > m.wounds) {
			m.wounds = stage;
			m.sprite.material.map = spriteTex(`dm:${stage}:${gore}:${m.art}`);
		}
		m.flash = 0.14;
		m.pulse = 0.18;
		// cutting down someone who has given up is remembered
		if (m.yielded) {
			m.yielded = false;
			const guilt = sin('violence');
			if (guilt) ui.log(guilt, 'bad');
		}
		m.chasing = true;
		m.pacified = false;
		if (m.hp > 0) {
			if (yields(m.type, m.key, m.hp, m.maxHp, m.boss) && !(m.burn! > 0) && m.bleed <= 0 && S.loc.kind === 'dungeon') {
				m.yielded = true;
				m.chasing = false;
				m.pacified = true;
				ui.log(`${foe(m, true)} throws down their arms! Press E to take a ransom or let them go.`, 'gold');
			}
			return;
		}
		const p = S.player;
		const idx = this.monsters.indexOf(m);
		if (idx >= 0) this.monsters.splice(idx, 1);
		this.dying.push({ sprite: m.sprite, life: FALL_TIME, size: m.size });
		audio.sfx('die');
		p.kills++;
		if (boost.killHp()) p.hp = Math.min(maxHp(p), p.hp + boost.killHp());
		if (boost.killMp()) p.mp = Math.min(maxMp(p), p.mp + boost.killMp());
		// Milestone #23 & #24: Echoes, Shardbearer World Shift, Boss Legendary Relic & Chaos
		const echoGain = Math.round(m.xp * (S.souls.covenant === 'bloodOath' ? 1.2 : 1) * (playerHasPassive(p.eq, 'soulCapture') ? 1.25 : 1));
		S.souls.echoes += echoGain;
		recordTakedown(S.stealth, true, m.name, m.x, m.z);
		if (this.map.kind === 'wilderness' && this.wild) {
			const ecoMsg = recordEcoKill(S.livingWorld, this.wild.climate, m.type);
			if (ecoMsg) ui.log(ecoMsg, 'info');
		}
		// a beast that has come back to be hunted again leaves no second relic
		if (m.boss && !(S.loc.kind === 'dungeon' && dstate(S.loc.id).killed.includes(m.key))) {
			const leg = claimVaultLegendary(S.world, `boss_${m.key}_${S.day}`);
			p.inv.push(leg);
			ui.log(`MYTHIC RELIC CLAIMED: ${leg.name}!`, 'gold');
			const phaseMsg = onShardbearerDefeated(S.souls);
			this.view.worldPhase = S.souls.worldPhase;
			ui.log(phaseMsg, 'gold');
			addTrophy(estate(), m.name, S.loc.kind === 'dungeon' ? S.world.dungeons.find((d) => d.id === (S.loc as { id: string }).id)?.name ?? 'the deep' : 'the wild', S.day);
			p.inv.push(remains(m.name));
			ui.log(`You take its remains: they could be forged into something.`, 'info');
			recordDeed(S.settlementId, `slew ${m.name.replace(/^The /, '')}`, 3);
			const deed = awardDeed(S.progression, `Slew ${m.name}`);
			if (deed) ui.log(deed, 'gold');
		}
		if (m.boss && S.loc.kind === 'dungeon' && !m.key.includes(':add')) {
			const st = dstate(S.loc.id);
			if (S.loc.id === `daily_${today()}` && !st.cleared) {
				const prize = dailyPrize(p.lvl);
				p.gold += prize;
				ui.log(`The day’s trial is yours! (+${prize}g)`, 'gold');
			}
			st.cleared ??= S.day;
		}
		if (S.loc.kind === 'dungeon') dstate(S.loc.id).killed.push(m.key);
		else this.markGone(m.key);
		this.ventureKill(m.key, m.type);
		ui.log(`${foe(m, true)} dies. (+${m.xp} xp)`, 'good');
		const lv = gainXp(p, m.xp);
		if (lv.length) audio.sfx('levelup');
		lv.forEach((s) => ui.log(s, 'gold'));
		const level = Math.round((m.xp / 8) | 0);
		const gold = 1 + Math.floor(Math.random() * 4) * (1 + Math.floor(level / 2)) + (m.boss ? 65 : 0);
		p.gold += gold;
		audio.sfx('coin');
		const rng = new RNG((Math.random() * 1e9) | 0);
		if (m.boss || rng.chance(0.2)) {
			const tier = Math.min(6, Math.floor(m.xp / 18) + (m.boss ? 1 : 0));
			const it = randomLoot(rng, tier);
			p.inv.push(it);
			ui.log(`Loot: ${it.name}`, 'gold');
		}
		if (rng.chance(0.4)) {
			const ing = ingredientForMonster(m.type);
			if (ing) {
				p.inv.push(ing);
				ui.log(`Harvested: ${ing.name} (cooking ingredient)`, 'info');
			}
		}
		if (m.boss && S.loc.kind === 'dungeon') {
			for (const q of bossSlain(S.loc.id)) ui.log(`${q.title} is ended. Return to ${S.world.settlements.find((s) => s.id === q.origin)?.name ?? 'town'} for your pay.`, 'good');
		}
		const left = partsFrom(m.type);
		if (left) {
			const item = part(left);
			p.inv.push(item);
			ui.log(`You cut away: ${item.name}.`, 'info');
		}
		for (const q of S.quests) {
			if (q.kind === 'slay' && !q.done && S.loc.kind === 'dungeon' && q.dungeon === S.loc.id && q.target === m.type) {
				q.have++;
				if (q.have >= q.need) {
					q.done = true;
					ui.log(`Contract complete: ${q.title}. Return to turn in.`, 'good');
				} else ui.log(`${q.title}: ${q.have}/${q.need}`, 'info');
			}
		}
		if (this.map.kind === 'arena' && this.monsters.length === 0) {
			S.underworld.arenaWins++;
			S.underworld.arenaRank = ARENA_RANKS[Math.min(5, Math.floor(S.underworld.arenaWins / 2))];
			const prize = 80 + S.underworld.arenaWins * 45;
			p.gold += prize;
			save();
			ui.log(`ARENA VICTORY! +${prize}g · New Rank: ${S.underworld.arenaRank}! Exit south to leave.`, 'gold');
		}
		if (this.map.kind === 'wild' && this.monsters.length === 0) {
			ui.log('Ambush defeated! Head east to the exit to continue your journey.', 'good');
		}
		this.refreshHud();
	},

	/** settle with one who has yielded: their purse, or their freedom */
	spare(this: Game, m: Monster, ransom: boolean, talked = false): void {
		const i = this.monsters.indexOf(m);
		if (i < 0) return;
		this.monsters.splice(i, 1);
		this.view.removeSprite(m.sprite);
		recordTakedown(S.stealth, false, m.name, m.x, m.z);
		if (S.loc.kind === 'dungeon') dstate(S.loc.id).killed.push(m.key);
		else this.markGone(m.key);
		const xp = Math.round(m.xp * (ransom ? 0.6 : 1));
		gainXp(S.player, xp).forEach((s) => ui.log(s, 'gold'));
		if (ransom) {
			const gold = ransomFor(m.xp);
			S.player.gold += gold;
			audio.sfx('coin');
			ui.log(`${foe(m, true)} buys their life for ${gold}g and runs. (+${xp} xp)`, 'good');
		} else {
			const town = this.curSettlement();
			S.society.regionRep[town.region] = (S.society.regionRep[town.region] ?? 0) + 2;
			if (!talked) ui.log(`You let ${foe(m)} go. Word of your mercy travels. (+${xp} xp, +2 standing)`, 'good');
		}
		this.refreshHud();
		save();
	},

	die(this: Game): void {
		if (this.cheatDeath()) return;
		this.dead = true;
		this.mouseDown = false;
		ui.log('You have been slain.', 'bad');
		deathScreen();
	},

	hitPlayer(this: Game, m: Monster): void {
		const p = S.player;
		if (S.sandboxPlus.godMode) return;
		// Milestone #23: Dodge i-frames & Timed Parry / Riposte
		if (S.souls.dodgeTimer > 0) {
			this.grantSkill('dodging', 2);
			return ui.log(`Quickstep i-frames! You evade ${m.name}’s strike cleanly.`, 'good');
		}
		if (S.souls.parryTimer > 0) {
			S.souls.parryTimer = 0;
			m.staggered = 3.5;
			audio.sfx('parry');
			this.spawnFloat(m.x, m.y + m.size + 0.3, m.z, 'PARRIED!', 'gold');
			ui.log(`PERFECT PARRY! ${m.name} is wide open for a Visceral Riposte!`, 'gold');
			if (playerHasPassive(p.eq, 'wardProc')) this.hurtMonster(m, 14);
			if (boost.has('van_k')) S.souls.flasks = Math.min(S.souls.maxFlasks, S.souls.flasks + 1);
			if (boost.activeRune() === 'parry_shock') {
				for (const o of this.monsters.slice()) if (Math.hypot(o.x - this.px, o.z - this.pz) < 3) this.hurtMonster(o, 20 * boost.rune());
				ui.log('Your rune bursts in a ring of sparks!', 'info');
			}
			return;
		}
		const dodgeSk = p.skills?.dodging ?? 10;
		const aug = augmentBonuses(S.limbs);
		const a = armorOf(p) + this.buffPower('shield') + aug.ac;
		const chance = Math.max(0.25, Math.min(0.9, 0.8 - effAttr(p, 'agi') * 0.01 - dodgeSk * 0.003 - a * 0.004));
		if (Math.random() > chance) {
			this.grantSkill('dodging', 1);
			return ui.log(`You dodge ${foe(m)}'s blow.`, '');
		}
		let raw = m.dmg[0] + Math.floor(Math.random() * (m.dmg[1] - m.dmg[0] + 1));
		if (hasTrait(p, 'darkWeak') && MONSTERS[m.type]?.fire) raw = Math.round(raw * 1.25);
		const blockMult = this.blocking && p.eq.offhand ? 0.45 : this.blocking ? 0.7 : 1;
		if (this.blocking) this.grantSkill('dodging', 1);
		const dmg = Math.max(1, Math.round(raw * (1 - a / (a + 25)) * blockMult * (1 - hardened(estate()))));
		p.hp -= dmg;
		recordPlayerDamageForRally(S.souls, dmg);
		this.hurtExtras(dmg);
		if (p.hp > 0 && p.hp < maxHp(p) * 0.15) {
			const mark = scar(estate(), Math.random(), Math.floor(Math.random() * 6));
			if (mark) ui.log(`That one will leave its mark: ${mark}.`, 'gold');
		}
		// the smoke rune goes off once, as the blow that takes you under a quarter lands
		if (boost.activeRune() === 'lowhp_smoke' && p.hp > 0 && p.hp < maxHp(p) * 0.25 && p.hp + dmg >= maxHp(p) * 0.25) {
			for (const o of this.monsters) {
				if (Math.hypot(o.x - this.px, o.z - this.pz) < 5) {
					o.staggered = 2.5 * boost.rune();
					o.chasing = false;
				}
			}
			ui.log('Your rune bursts into blinding smoke!', 'gold');
		}
		// a brute's blow throws you back
		if (m.role === 'brute' && !this.blocking) {
			const d = Math.hypot(this.px - m.x, this.pz - m.z) || 1;
			const nx = this.px + ((this.px - m.x) / d) * 0.6;
			const nz = this.pz + ((this.pz - m.z) / d) * 0.6;
			if (!this.blocked(nx, nz, R_MON, this.py)) {
				this.px = nx;
				this.pz = nz;
			}
		}
		ui.hurt();
		audio.sfx('hurt');
		ui.log(`${foe(m, true)} hits you for ${dmg}${this.blocking ? ' (blocked)' : ''}.`, 'bad');
		if (dmg >= 5 && Math.random() < 0.25) {
			const limbMsg = damagePlayerLimb(S.limbs, dmg);
			if (limbMsg) ui.log(limbMsg, 'bad');
		}
		const affMsg = maybeContractAffliction(p, m.type, S.day);
		if (affMsg) ui.log(affMsg, 'bad');
		if (p.hp <= 0) {
			const bsMsg = dropBloodstainOnDeath(S.souls, this.map.kind, S.loc.kind === 'dungeon' ? S.loc.id : S.settlementId, this.px, this.pz);
			if (bsMsg) ui.log(bsMsg, 'bad');
			this.die();
		}
	},

	/** Milestone #24: Dishonored / Deus Ex Supernatural & Tech Traversal Powers */
	castImmersivePower(this: Game, power: ImmersivePower): void {
		const p = S.player;
		const costs: Record<ImmersivePower, number> = { blink: 12, darkVision: 10, possession: 16, bendTime: 20 };
		const cost = costs[power];
		if (p.mp < cost) return ui.log(`Need ${cost} MP/Resource for ${power}.`, 'bad');
		p.mp -= cost;
		if (power === 'blink') {
			const fx = -Math.sin(this.yaw);
			const fz = -Math.cos(this.yaw);
			for (let step = 4.5; step >= 1; step -= 0.5) {
				const nx = this.px + fx * step;
				const nz = this.pz + fz * step;
				if (!this.blocked(nx, nz, 0.3, this.py + 1.2)) {
					this.px = nx;
					this.pz = nz;
					this.py = this.elevAt(nx, nz);
					audio.sfx('blink');
					ui.log('Blink! You warp forward across the shadows.', 'gold');
					return;
				}
			}
			ui.log('No clear landing point for Blink.', 'bad');
		} else if (power === 'darkVision') {
			S.stealth.darkVisionTimer = 14;
			this.view.lightBoost = Math.max(this.view.lightBoost, 0.9);
			audio.sfx('cast');
			ui.log('Dark Vision / Cyber-Optics active (14s): guard awareness & shadows illuminated!', 'gold');
		} else if (power === 'possession') {
			S.stealth.possessionTimer = 10;
			audio.sfx('cast');
			ui.log('Possession / Drone-Hack active (10s): slip past patrols undetected!', 'gold');
		} else if (power === 'bendTime') {
			S.stealth.bendTimeTimer = 6;
			audio.sfx('cast');
			ui.log('BEND TIME! The world slows to a crawl for 6 seconds!', 'gold');
		}
		this.refreshHud();
	},
};
