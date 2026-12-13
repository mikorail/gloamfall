import { headBox } from './feel';
import { hash } from './rng';
import { folkTex } from './folk';
import { formTex, woundTex } from './monsterforms';
import * as THREE from 'three';
import { whenArt } from './art';
import { ART_SIZE, ART_SIZE_HD, pixelate, pixelLook } from './pixel';
import { type Livery, liveryOf, parseMarks, recolour, setOnGround, themeTint } from './liveries';
import { drawParts } from './parts';
import { parseDoll, partUrl } from './doll';
import { TexCache } from './lru';
import type { GenreId } from './limbs';
import { proceduralCreatureTex } from './nms_gen';
import { procHumanoidTex } from './proc_assets';

const cache = new Map<string, THREE.CanvasTexture>();
const painted = new TexCache(320);
type G = CanvasRenderingContext2D;
const P = (g: G, c: string, x: number, y: number, w = 1, h = 1) => {
	g.fillStyle = c;
	g.fillRect(x, y, w, h);
};

function human(g: G, skin: string, cloth: string, dark: string, eye = '#f33') {
	P(g, skin, 12, 3, 8, 8);
	P(g, eye, 14, 6, 1, 2);
	P(g, eye, 17, 6, 1, 2);
	P(g, cloth, 10, 11, 12, 10);
	P(g, skin, 7, 12, 3, 9);
	P(g, skin, 22, 12, 3, 9);
	P(g, dark, 11, 21, 4, 9);
	P(g, dark, 17, 21, 4, 9);
}

const hair = (g: G, c: string) => {
	P(g, c, 11, 2, 10, 3);
	P(g, c, 10, 4, 2, 5);
	P(g, c, 20, 4, 2, 5);
};

const draw: Record<string, (g: G) => void> = {
	villager(g) {
		human(g, '#e0b090', '#4a6aa0', '#3a3028', '#222');
		hair(g, '#5a3a20');
	},
	villager2(g) {
		human(g, '#d8a888', '#a04a4a', '#6a3030', '#222');
		P(g, '#a04a4a', 10, 21, 12, 7);
		hair(g, '#c08a40');
	},
	merchant(g) {
		human(g, '#e0b090', '#7a5a3a', '#3a2a18', '#222');
		P(g, '#e8e0c8', 11, 14, 10, 9);
		P(g, '#5a3a20', 9, 1, 14, 3);
		P(g, '#5a3a20', 11, 0, 10, 2);
	},
	mage_npc(g) {
		human(g, '#e0b898', '#3c3a8a', '#242258', '#222');
		P(g, '#3c3a8a', 9, 21, 14, 9);
		P(g, '#d8b050', 14, 11, 4, 19);
		P(g, '#2e2c70', 10, 0, 12, 4);
	},
	priest(g) {
		human(g, '#e0b898', '#ddd6c2', '#a89f88', '#222');
		P(g, '#d8b050', 14, 12, 4, 12);
		P(g, '#d8b050', 12, 15, 8, 2);
	},
	banker(g) {
		human(g, '#e0b090', '#2e4a36', '#1e3022', '#222');
		P(g, '#d8b050', 13, 12, 6, 4);
		hair(g, '#888');
	},
	guard(g) {
		human(g, '#e0b090', '#7a8088', '#40444a', '#222');
		P(g, '#9aa0a8', 11, 1, 10, 5);
		P(g, '#654', 26, 2, 1, 27);
		P(g, '#ccd', 25, 0, 3, 4);
	},
	bandit(g) {
		human(g, '#d4a484', '#4a382c', '#2a2018', '#222');
		P(g, '#2a2018', 11, 1, 10, 5);
		P(g, '#8a2a2a', 12, 8, 8, 3);
		P(g, '#ccc', 26, 8, 2, 12);
	},
	wolf(g) {
		P(g, '#7a7e86', 5, 17, 17, 8);
		P(g, '#8e929a', 20, 14, 8, 7);
		P(g, '#ffdd44', 25, 16, 2, 1);
		P(g, '#5a5e66', 7, 25, 3, 5);
		P(g, '#5a5e66', 18, 25, 3, 5);
		P(g, '#6a6e76', 2, 18, 4, 2);
	},
	rat(g) {
		P(g, '#6b5236', 6, 20, 16, 7);
		P(g, '#7d6243', 20, 17, 8, 8);
		P(g, '#a07860', 24, 15, 2, 3);
		P(g, '#ff4466', 26, 20, 1, 1);
		P(g, '#e0a090', 28, 22, 2, 1);
		P(g, '#c08070', 2, 24, 5, 1);
		P(g, '#c08070', 0, 22, 3, 1);
		P(g, '#4a3826', 8, 27, 3, 2);
		P(g, '#4a3826', 18, 27, 3, 2);
	},
	spider(g) {
		P(g, '#2a2030', 10, 14, 12, 10);
		P(g, '#3a2c44', 12, 12, 8, 4);
		P(g, '#ff3030', 13, 13, 2, 1);
		P(g, '#ff3030', 17, 13, 2, 1);
		for (let i = 0; i < 4; i++) {
			P(g, '#1c1424', 3 + i * 2, 12 + i * 4, 8 - i, 1);
			P(g, '#1c1424', 21 + i, 12 + i * 4, 8 - i, 1);
			P(g, '#1c1424', 3 + i, 10 + i * 5, 1, 4);
			P(g, '#1c1424', 28 - i, 10 + i * 5, 1, 4);
		}
	},
	goblin(g) {
		human(g, '#5f9a3a', '#6a4a2a', '#3a2a18', '#ff0');
		P(g, '#5f9a3a', 9, 4, 3, 2);
		P(g, '#5f9a3a', 20, 4, 3, 2);
		P(g, '#ddd', 26, 10, 1, 9);
		P(g, '#654', 25, 19, 3, 2);
	},
	skeleton(g) {
		human(g, '#e4e0cc', '#cfcab4', '#bdb8a2', '#000');
		P(g, '#222', 14, 6, 2, 2);
		P(g, '#222', 17, 6, 2, 2);
		P(g, '#222', 15, 10, 3, 1);
		for (let y = 12; y < 20; y += 2) P(g, '#6d6a5c', 11, y, 10, 1);
		P(g, '#ddd', 26, 8, 1, 12);
		P(g, '#888', 24, 20, 5, 1);
	},
	orc(g) {
		P(g, '#4c6b3a', 11, 2, 10, 9);
		P(g, '#ffe070', 13, 6, 2, 2);
		P(g, '#ffe070', 17, 6, 2, 2);
		P(g, '#eee', 13, 10, 1, 3);
		P(g, '#eee', 18, 10, 1, 3);
		P(g, '#5a4636', 8, 11, 16, 11);
		P(g, '#4c6b3a', 4, 12, 4, 10);
		P(g, '#4c6b3a', 24, 12, 4, 10);
		P(g, '#2e2a26', 10, 22, 5, 8);
		P(g, '#2e2a26', 17, 22, 5, 8);
		P(g, '#777', 27, 6, 4, 6);
		P(g, '#543', 28, 12, 2, 10);
	},
	wraith(g) {
		g.globalAlpha = 0.85;
		P(g, '#2c3a6a', 10, 3, 12, 8);
		P(g, '#1a2248', 8, 11, 16, 14);
		P(g, '#1a2248', 10, 25, 4, 4);
		P(g, '#1a2248', 18, 26, 5, 3);
		P(g, '#202c58', 6, 14, 3, 8);
		P(g, '#202c58', 23, 14, 3, 8);
		g.globalAlpha = 1;
		P(g, '#8ef', 13, 6, 2, 2);
		P(g, '#8ef', 17, 6, 2, 2);
		P(g, '#06080f', 13, 9, 6, 2);
	},
	ogre(g) {
		P(g, '#a08060', 10, 1, 12, 10);
		P(g, '#f44', 12, 5, 2, 2);
		P(g, '#f44', 18, 5, 2, 2);
		P(g, '#eee', 12, 10, 2, 3);
		P(g, '#eee', 18, 10, 2, 3);
		P(g, '#6a4a30', 6, 11, 20, 12);
		P(g, '#a08060', 1, 12, 5, 12);
		P(g, '#a08060', 26, 12, 5, 12);
		P(g, '#3a2c20', 8, 23, 6, 8);
		P(g, '#3a2c20', 18, 23, 6, 8);
		P(g, '#5a4028', 28, 2, 3, 20);
		P(g, '#8a6a40', 27, 0, 5, 5);
	},
	drowned(g) {
		human(g, '#52787a', '#2c4a52', '#1c3038', '#6ff');
		P(g, '#3a6650', 10, 2, 12, 4);
		P(g, '#3a6650', 9, 13, 14, 3);
	},
	imp(g) {
		human(g, '#c84028', '#802018', '#501410', '#ff0');
		P(g, '#401008', 11, 0, 2, 4);
		P(g, '#401008', 19, 0, 2, 4);
		P(g, '#ff8820', 25, 10, 4, 4);
	},
	golem(g) {
		P(g, '#4a3634', 9, 2, 14, 10);
		P(g, '#ff8020', 12, 5, 3, 2);
		P(g, '#ff8020', 17, 5, 3, 2);
		P(g, '#3a2826', 5, 12, 22, 12);
		P(g, '#ff6010', 11, 15, 10, 3);
		P(g, '#4a3634', 2, 13, 4, 12);
		P(g, '#4a3634', 26, 13, 4, 12);
		P(g, '#2e2020', 8, 24, 6, 7);
		P(g, '#2e2020', 18, 24, 6, 7);
	},
	frostgiant(g) {
		P(g, '#8cc8e8', 9, 1, 14, 10);
		P(g, '#fff', 12, 5, 2, 2);
		P(g, '#fff', 18, 5, 2, 2);
		P(g, '#d8f0ff', 10, 9, 12, 4);
		P(g, '#487898', 5, 11, 22, 13);
		P(g, '#8cc8e8', 1, 12, 4, 12);
		P(g, '#8cc8e8', 27, 12, 4, 12);
		P(g, '#305068', 8, 24, 6, 7);
		P(g, '#305068', 18, 24, 6, 7);
	},
	lich(g) {
		human(g, '#d8d2bc', '#3a1a4e', '#220e30', '#a6f');
		P(g, '#d8b050', 11, 0, 10, 3);
		P(g, '#d8b050', 12, 0, 2, 1);
		P(g, '#d8b050', 18, 0, 2, 1);
		P(g, '#8a4ad0', 25, 5, 4, 4);
		P(g, '#543', 26, 9, 2, 20);
	},
	harpy(g) {
		P(g, '#d8a888', 13, 5, 6, 6);
		P(g, '#ff4', 14, 7, 1, 1);
		P(g, '#ff4', 17, 7, 1, 1);
		P(g, '#6a4858', 11, 11, 10, 9);
		P(g, '#8a5870', 1, 7, 10, 8);
		P(g, '#8a5870', 21, 7, 10, 8);
		P(g, '#523846', 3, 15, 7, 4);
		P(g, '#523846', 22, 15, 7, 4);
		P(g, '#d8a040', 12, 20, 3, 7);
		P(g, '#d8a040', 17, 20, 3, 7);
	},
	wyvern(g) {
		P(g, '#4a6e3a', 10, 8, 12, 10);
		P(g, '#3a582c', 0, 4, 11, 10);
		P(g, '#3a582c', 21, 4, 11, 10);
		P(g, '#689050', 12, 3, 8, 6);
		P(g, '#f44', 13, 5, 2, 1);
		P(g, '#f44', 17, 5, 2, 1);
		P(g, '#3a582c', 14, 18, 4, 11);
		P(g, '#e8d060', 13, 28, 6, 2);
	},
	drake(g) {
		P(g, '#3a2238', 9, 7, 14, 11);
		P(g, '#5a2248', 0, 2, 10, 12);
		P(g, '#5a2248', 22, 2, 10, 12);
		P(g, '#2a1628', 11, 2, 10, 6);
		P(g, '#ff6020', 13, 4, 2, 2);
		P(g, '#ff6020', 17, 4, 2, 2);
		P(g, '#4a1830', 13, 18, 6, 11);
	},
	skywisp(g) {
		const gr = g.createRadialGradient(16, 16, 2, 16, 16, 14);
		gr.addColorStop(0, '#ffffff');
		gr.addColorStop(0.4, '#88e8ff');
		gr.addColorStop(1, 'rgba(60,140,255,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 32, 32);
	},
	shark(g) {
		P(g, '#506878', 5, 13, 22, 7);
		P(g, '#7890a0', 13, 8, 5, 6);
		P(g, '#c8d4dc', 7, 18, 18, 3);
		P(g, '#111', 23, 15, 2, 2);
		P(g, '#405664', 1, 10, 5, 12);
	},
	kraken(g) {
		P(g, '#6a385c', 9, 4, 14, 11);
		P(g, '#ff4', 12, 9, 2, 2);
		P(g, '#ff4', 18, 9, 2, 2);
		for (let x = 4; x <= 24; x += 5) P(g, '#522846', x, 15, 3, 14);
	},
	assassin(g) {
		human(g, '#d0a080', '#1e1418', '#120a0d', '#f33');
		P(g, '#181014', 10, 1, 12, 5);
		P(g, '#a01824', 10, 12, 12, 3);
		P(g, '#ddd', 26, 9, 2, 10);
	},
	chest(g) {
		P(g, '#5a3a1c', 5, 15, 22, 12);
		P(g, '#7a5028', 5, 15, 22, 4);
		P(g, '#c8a840', 5, 19, 22, 1);
		P(g, '#c8a840', 14, 17, 4, 5);
		P(g, '#2a1a0c', 5, 27, 22, 1);
	},
	chest_open(g) {
		P(g, '#5a3a1c', 5, 17, 22, 10);
		P(g, '#120c06', 7, 18, 18, 4);
		P(g, '#7a5028', 5, 10, 22, 4);
		P(g, '#c8a840', 9, 22, 14, 2);
	},
	fireball(g) {
		const gr = g.createRadialGradient(16, 16, 1, 16, 16, 14);
		gr.addColorStop(0, '#fffbe0');
		gr.addColorStop(0.3, '#ffc030');
		gr.addColorStop(0.7, '#e03a10');
		gr.addColorStop(1, 'rgba(120,20,0,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 32, 32);
	},
	frostbolt(g) {
		const gr = g.createRadialGradient(16, 16, 1, 16, 16, 14);
		gr.addColorStop(0, '#ffffff');
		gr.addColorStop(0.35, '#9be8ff');
		gr.addColorStop(0.75, '#2a78d8');
		gr.addColorStop(1, 'rgba(20,60,140,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 32, 32);
	},
	shockbolt(g) {
		const gr = g.createRadialGradient(16, 16, 1, 16, 16, 14);
		gr.addColorStop(0, '#ffffff');
		gr.addColorStop(0.35, '#e8d0ff');
		gr.addColorStop(0.75, '#8a40e8');
		gr.addColorStop(1, 'rgba(70,20,140,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 32, 32);
	},
	boom(g) {
		const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
		gr.addColorStop(0, 'rgba(255,240,170,0.95)');
		gr.addColorStop(0.5, 'rgba(255,120,30,0.7)');
		gr.addColorStop(1, 'rgba(120,20,0,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 32, 32);
	},
	// Milestone #18: Expanded NPC professions with visual uniform hints
	tailor(g) {
		human(g, '#e0b898', '#8a3a7a', '#4a1e44', '#222');
		P(g, '#f0d878', 11, 13, 10, 2); // measuring tape
		P(g, '#ddd', 25, 11, 2, 6); // shears
		hair(g, '#503020');
	},
	tanner(g) {
		human(g, '#d29e78', '#784828', '#3e2412', '#222');
		P(g, '#a06a3c', 10, 12, 12, 10); // leather apron
		hair(g, '#3a2a1c');
	},
	bookseller(g) {
		human(g, '#e0b898', '#4a3a6a', '#2c2240', '#222');
		P(g, '#c89b3c', 23, 13, 5, 7); // held tome
		P(g, '#f0e6c8', 24, 14, 3, 5);
		hair(g, '#9a9a9a');
	},
	shipwright(g) {
		human(g, '#cf9c74', '#2a4c74', '#1a2e4a', '#222');
		P(g, '#e8e0c8', 11, 11, 10, 3); // sailor collar
		P(g, '#6a4828', 25, 9, 2, 12); // mallet
		hair(g, '#4a321e');
	},
	locksmith(g) {
		human(g, '#dcb08c', '#48545c', '#2a3238', '#222');
		P(g, '#e8c848', 12, 19, 8, 2); // key ring belt
		P(g, '#88d0ff', 13, 5, 3, 2); // jeweler loupe
		hair(g, '#2e2a28');
	},
	physician(g) {
		human(g, '#e4bca0', '#d8d4c8', '#5c5850', '#222');
		P(g, '#b82828', 15, 12, 2, 7); // crimson cross
		P(g, '#b82828', 13, 14, 6, 2);
		hair(g, '#666');
	},
	farmer(g) {
		human(g, '#d8a47c', '#6a7c3a', '#4a3a22', '#222');
		P(g, '#d8b858', 8, 1, 16, 3); // straw hat
		P(g, '#c4a040', 11, 0, 10, 2);
		P(g, '#7a5a30', 26, 6, 1, 20); // pitchfork
	},
	miner(g) {
		human(g, '#c89674', '#58504a', '#302a26', '#222');
		P(g, '#b89030', 11, 1, 10, 4); // helmet
		P(g, '#ffee70', 15, 2, 2, 2); // headlamp
		P(g, '#889', 24, 7, 5, 2); // pickaxe
		P(g, '#654', 26, 9, 1, 14);
	},
	bard(g) {
		human(g, '#e0b898', '#c83848', '#5a1e2e', '#222');
		P(g, '#f0d060', 10, 0, 4, 4); // feathered cap
		P(g, '#b87830', 22, 12, 5, 8); // lute
		hair(g, '#7a4a24');
	},
	stablemaster(g) {
		human(g, '#d4a07a', '#5a442c', '#342618', '#222');
		P(g, '#8a6438', 10, 14, 12, 4); // saddle belt
		P(g, '#d4a848', 24, 12, 3, 6); // horseshoe
		hair(g, '#4a3420');
	},
	// Milestone #23 & #24: Soulsborne & Stealth entities
	invader(g) {
		human(g, '#a82028', '#681018', '#38080c', '#ff4444');
		P(g, '#ff3030', 11, 1, 10, 4);
		P(g, '#ff5050', 26, 6, 2, 16);
	},
	field_boss(g) {
		P(g, '#282430', 7, 1, 18, 11);
		P(g, '#ff8820', 12, 5, 3, 2);
		P(g, '#ff8820', 17, 5, 3, 2);
		P(g, '#4a3848', 4, 12, 24, 14);
		P(g, '#d8b050', 12, 12, 8, 10);
		P(g, '#1c1824', 7, 26, 6, 6);
		P(g, '#1c1824', 19, 26, 6, 6);
		P(g, '#ffd070', 28, 1, 3, 24);
	},
	bloodstain(g) {
		const gr = g.createRadialGradient(16, 22, 1, 16, 22, 12);
		gr.addColorStop(0, '#ffdf80');
		gr.addColorStop(0.45, '#d02030');
		gr.addColorStop(1, 'rgba(90,0,10,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 32, 32);
	},
	body_down(g) {
		P(g, '#5a5048', 4, 22, 24, 6);
		P(g, '#d4a888', 22, 21, 6, 5);
		P(g, '#3a3028', 4, 24, 8, 4);
	},
	// Massive NPC & Genre Citizen Sprite Expansion (16 new humanoids)
	noble_m(g) {
		human(g, '#e4bca0', '#6a1e3e', '#3a1022', '#222');
		P(g, '#e8c450', 11, 11, 10, 3);
		P(g, '#6a1e3e', 10, 0, 12, 4);
		P(g, '#f0d878', 14, 0, 4, 2);
	},
	noble_f(g) {
		human(g, '#e8c4a8', '#2c5a8a', '#1a3858', '#222');
		P(g, '#2c5a8a', 9, 21, 14, 9);
		P(g, '#f0d060', 12, 1, 8, 2);
		hair(g, '#a86a28');
	},
	knight(g) {
		human(g, '#c8d0d8', '#909aa8', '#56606e', '#222');
		P(g, '#b8c2ce', 11, 1, 10, 6);
		P(g, '#c82828', 14, 0, 4, 3);
		P(g, '#e0e6ee', 26, 4, 2, 18);
	},
	ranger(g) {
		human(g, '#d6a480', '#2e5c34', '#1c3a20', '#222');
		P(g, '#244a2a', 10, 1, 12, 4);
		P(g, '#8a5a2c', 25, 6, 2, 16);
	},
	monk(g) {
		human(g, '#d8a682', '#c87c2a', '#7c4814', '#222');
		P(g, '#e0a038', 10, 14, 12, 3);
		P(g, '#7a5228', 25, 3, 2, 24);
	},
	pirate(g) {
		human(g, '#cf9670', '#8c2828', '#22242a', '#222');
		P(g, '#1e1e24', 8, 1, 16, 4);
		P(g, '#f0e6d2', 14, 2, 4, 2);
		P(g, '#ddd', 26, 9, 2, 12);
	},
	alchemist(g) {
		human(g, '#dfc0a0', '#386c5c', '#1e4036', '#222');
		P(g, '#66ff99', 24, 15, 4, 5);
		P(g, '#b8d8e8', 13, 5, 6, 2);
		hair(g, '#8a8a8a');
	},
	jester(g) {
		human(g, '#e8c4a8', '#c83232', '#2a4ca8', '#222');
		P(g, '#f0d040', 10, 11, 12, 2);
		P(g, '#c83232', 8, 1, 6, 4);
		P(g, '#2a4ca8', 18, 1, 6, 4);
		P(g, '#f0d040', 7, 3, 2, 2);
		P(g, '#f0d040', 23, 3, 2, 2);
	},
	cyborg_npc(g) {
		human(g, '#b8c4d0', '#24283c', '#141828', '#0ff');
		P(g, '#00e8ff', 13, 5, 6, 2);
		P(g, '#ff30b0', 10, 13, 12, 2);
		P(g, '#00e8ff', 22, 12, 3, 9);
	},
	steam_engineer(g) {
		human(g, '#dca884', '#7a4e2c', '#3c2616', '#222');
		P(g, '#d8a840', 11, 4, 10, 3); // brass goggles
		P(g, '#70d8ff', 13, 5, 2, 2);
		P(g, '#70d8ff', 17, 5, 2, 2);
		P(g, '#b88630', 25, 10, 3, 12);
	},
	wasteland_scav(g) {
		human(g, '#c49270', '#6e523a', '#3a2c20', '#222');
		P(g, '#444', 12, 7, 8, 4); // respirator mask
		P(g, '#d87830', 10, 12, 12, 4);
		P(g, '#888', 25, 7, 2, 15);
	},
	cultist(g) {
		human(g, '#c8b8c8', '#3c1e4a', '#200e2a', '#d866ff');
		P(g, '#3c1e4a', 10, 0, 12, 7);
		P(g, '#d866ff', 14, 14, 4, 8);
	},
	elven_mage(g) {
		human(g, '#e8d0b4', '#2e7858', '#1a4834', '#4f8');
		P(g, '#e8d0b4', 9, 5, 3, 2);
		P(g, '#e8d0b4', 20, 5, 3, 2);
		P(g, '#f0d870', 12, 1, 8, 2);
		hair(g, '#f0e2a0');
	},
	dwarf_smith(g) {
		human(g, '#d8a080', '#6a3c28', '#3c2216', '#222');
		P(g, '#9a4a20', 11, 8, 10, 7); // thick beard
		P(g, '#889', 24, 8, 5, 4); // hammer
		P(g, '#654', 26, 12, 2, 10);
	},
	// Massive Monster & Beast Sprite Expansion (15 new creatures)
	bear(g) {
		P(g, '#5c3c24', 5, 11, 20, 13);
		P(g, '#6c482c', 18, 8, 10, 9);
		P(g, '#222', 25, 11, 2, 2);
		P(g, '#3e2616', 7, 24, 4, 6);
		P(g, '#3e2616', 18, 24, 4, 6);
	},
	boar(g) {
		P(g, '#5a4438', 6, 16, 18, 10);
		P(g, '#f0e8d0', 24, 20, 4, 2);
		P(g, '#ff4444', 22, 18, 2, 1);
		P(g, '#3a2c24', 8, 26, 3, 4);
		P(g, '#3a2c24', 18, 26, 3, 4);
	},
	giant_bat(g) {
		P(g, '#382a42', 12, 10, 8, 10);
		P(g, '#281c32', 1, 7, 11, 8);
		P(g, '#281c32', 20, 7, 11, 8);
		P(g, '#ff3050', 13, 13, 2, 2);
		P(g, '#ff3050', 17, 13, 2, 2);
	},
	slime(g) {
		P(g, '#38c868', 6, 16, 20, 12);
		P(g, '#60f090', 9, 12, 14, 6);
		P(g, '#aaffcc', 11, 15, 4, 3);
		P(g, '#145028', 11, 20, 2, 2);
		P(g, '#145028', 19, 20, 2, 2);
	},
	mimic(g) {
		P(g, '#7c4c24', 5, 11, 22, 17);
		P(g, '#22080c', 7, 16, 18, 7);
		for (let x = 8; x < 24; x += 4) P(g, '#fff', x, 16, 2, 3);
		P(g, '#ff4060', 12, 19, 8, 3);
		P(g, '#ffdd30', 10, 12, 2, 2);
		P(g, '#ffdd30', 20, 12, 2, 2);
	},
	gargoyle(g) {
		P(g, '#727680', 10, 5, 12, 10);
		P(g, '#5a5e68', 2, 8, 8, 12);
		P(g, '#5a5e68', 22, 8, 8, 12);
		P(g, '#686c76', 9, 15, 14, 12);
		P(g, '#ff6030', 13, 9, 2, 2);
		P(g, '#ff6030', 17, 9, 2, 2);
	},
	minotaur(g) {
		P(g, '#7a482c', 9, 3, 14, 10);
		P(g, '#e8e0c8', 5, 1, 5, 4);
		P(g, '#e8e0c8', 22, 1, 5, 4);
		P(g, '#ff4020', 12, 7, 2, 2);
		P(g, '#ff4020', 18, 7, 2, 2);
		P(g, '#5c321c', 6, 13, 20, 13);
		P(g, '#3a2014', 9, 26, 5, 6);
		P(g, '#3a2014', 18, 26, 5, 6);
		P(g, '#aaa', 26, 3, 5, 10);
	},
	vampire_lord(g) {
		human(g, '#d8d0dc', '#241428', '#140a18', '#ff2030');
		P(g, '#8a1424', 6, 10, 20, 18);
		P(g, '#241428', 10, 11, 12, 16);
		P(g, '#f0e8ff', 14, 9, 1, 2);
		P(g, '#f0e8ff', 17, 9, 1, 2);
	},
	necromancer(g) {
		human(g, '#b4c0b8', '#222432', '#12141c', '#60ff80');
		P(g, '#181a24', 10, 0, 12, 6);
		P(g, '#60ff80', 25, 2, 4, 4);
		P(g, '#5a4430', 26, 6, 2, 22);
	},
	clockwork_spider(g) {
		P(g, '#b88636', 9, 12, 14, 11);
		P(g, '#7c5620', 11, 14, 10, 7);
		P(g, '#40e8ff', 14, 16, 4, 3);
		for (let i = 0; i < 4; i++) {
			P(g, '#d4a448', 2 + i * 2, 11 + i * 4, 7, 2);
			P(g, '#d4a448', 23 - i * 2, 11 + i * 4, 7, 2);
		}
	},
	cyber_drone(g) {
		P(g, '#323a4e', 8, 9, 16, 10);
		P(g, '#00e8ff', 13, 12, 6, 4);
		P(g, '#ff3060', 15, 13, 2, 2);
		P(g, '#687490', 3, 11, 5, 3);
		P(g, '#687490', 24, 11, 5, 3);
	},
	rad_scorpion(g) {
		P(g, '#7a8a38', 7, 17, 16, 9);
		P(g, '#a8e040', 20, 8, 5, 10);
		P(g, '#d8ff50', 18, 6, 4, 4);
		P(g, '#525c24', 2, 16, 6, 5);
		P(g, '#ff4020', 9, 19, 2, 2);
	},
	void_horror(g) {
		P(g, '#1c1034', 7, 6, 18, 18);
		P(g, '#9040ff', 11, 10, 10, 10);
		P(g, '#fff', 13, 13, 6, 4);
		P(g, '#100420', 15, 14, 2, 2);
		for (let x = 7; x <= 23; x += 4) P(g, '#4a2080', x, 24, 2, 7);
	},
	treant(g) {
		P(g, '#5a3e24', 9, 10, 14, 18);
		P(g, '#2e7c36', 4, 2, 24, 11);
		P(g, '#4ca848', 8, 4, 16, 6);
		P(g, '#ffe050', 12, 15, 2, 2);
		P(g, '#ffe050', 18, 15, 2, 2);
	},
	phoenix(g) {
		P(g, '#ff6818', 11, 8, 10, 12);
		P(g, '#ffaa20', 2, 6, 10, 9);
		P(g, '#ffaa20', 20, 6, 10, 9);
		P(g, '#fff070', 13, 10, 6, 6);
		P(g, '#e02810', 12, 20, 8, 9);
	},
	// Per-Genre Distinct Citizen & Faction Sprites (Cyberpunk, Steampunk, Wasteland, Solarpunk, Biopunk, Twilight, Cosmic)
	netrunner(g) {
		human(g, '#c8b4a8', '#1c1830', '#100c20', '#0ff');
		P(g, '#ff20b0', 11, 4, 10, 3); // neon visor
		P(g, '#00f0ff', 10, 12, 12, 2);
		P(g, '#ff20b0', 7, 15, 3, 4);
		P(g, '#00f0ff', 22, 15, 3, 4);
	},
	corp_exec(g) {
		human(g, '#e2bca0', '#1e2430', '#12161e', '#222');
		P(g, '#e8eef8', 14, 11, 4, 8); // crisp shirt
		P(g, '#d82040', 15, 12, 2, 7); // neon tie
		hair(g, '#30343c');
	},
	street_samurai(g) {
		human(g, '#d8a888', '#8a1828', '#221420', '#0ff');
		P(g, '#00e8ff', 26, 2, 2, 20); // neon katana
		P(g, '#ff3070', 10, 11, 12, 3);
		hair(g, '#181820');
	},
	cyber_guard(g) {
		human(g, '#404858', '#262e3c', '#181e28', '#ff3040');
		P(g, '#ff3040', 12, 5, 8, 2); // tactical visor
		P(g, '#00d8ff', 10, 12, 12, 2);
		P(g, '#8898b0', 25, 8, 3, 12);
	},
	airship_captain(g) {
		human(g, '#dca884', '#283c64', '#18243c', '#222');
		P(g, '#e0b848', 10, 11, 12, 2); // brass epaulets
		P(g, '#e0b848', 14, 13, 4, 7);
		P(g, '#283c64', 8, 1, 16, 4);
		P(g, '#e0b848', 11, 2, 10, 2);
	},
	clockwork_guard(g) {
		human(g, '#b88636', '#8a6224', '#503814', '#40e8ff');
		P(g, '#d8a848', 11, 1, 10, 6);
		P(g, '#40e8ff', 14, 14, 4, 4); // aether core
		P(g, '#d8a848', 26, 3, 2, 22);
	},
	raider_npc(g) {
		human(g, '#c89270', '#5a3224', '#2e1a14', '#ff5020');
		P(g, '#d84020', 14, 0, 4, 4); // mohawk
		P(g, '#888', 9, 11, 4, 4); // scrap pauldron
		P(g, '#aaa', 25, 7, 3, 14);
	},
	vault_dweller(g) {
		human(g, '#e0b494', '#2658a8', '#1a3c78', '#222');
		P(g, '#f0d038', 10, 14, 12, 2); // vault jumpsuit stripe
		P(g, '#f0d038', 14, 12, 4, 6);
		hair(g, '#5a3a20');
	},
	solar_gardener(g) {
		human(g, '#d8a680', '#e8ece2', '#4a9868', '#222');
		P(g, '#60c878', 10, 12, 12, 5);
		P(g, '#f0d860', 11, 1, 10, 3);
		P(g, '#50b868', 24, 10, 4, 8);
	},
	eco_architect(g) {
		human(g, '#e4bca0', '#f0f4ee', '#387870', '#222');
		P(g, '#40c8b0', 12, 11, 8, 9);
		P(g, '#f0c848', 13, 4, 6, 2);
		hair(g, '#4a3828');
	},
	gene_splicer(g) {
		human(g, '#a8c8b0', '#3c2848', '#201428', '#70ff80');
		P(g, '#70ff80', 10, 13, 12, 3);
		P(g, '#b0ff90', 24, 13, 4, 6);
	},
	chitin_guard(g) {
		human(g, '#6e8c58', '#4a603c', '#2a3822', '#c0ff50');
		P(g, '#8eb068', 10, 1, 12, 6);
		P(g, '#c0ff50', 25, 5, 3, 17);
	},
	blood_hunter(g) {
		human(g, '#d4c4c8', '#221c24', '#120e14', '#ff3040');
		P(g, '#18141c', 7, 1, 18, 4); // tricorne hunter hat
		P(g, '#18141c', 11, 0, 10, 2);
		P(g, '#9a1824', 10, 11, 12, 3); // crimson scarf
		P(g, '#ccc', 26, 5, 2, 19); // saw cleaver
	},
	void_scholar(g) {
		human(g, '#b8b0d8', '#1c1438', '#0e0a20', '#d080ff');
		P(g, '#d080ff', 10, 1, 12, 4);
		P(g, '#9050ff', 13, 12, 6, 10);
		P(g, '#d080ff', 25, 3, 3, 4);
	},
};

const FILE_SPRITE_MAP: Record<string, { url: string; hueShift?: number; flip?: boolean; bright?: number }> = {
	skeleton: { url: '/assets/spr_undead_01.webp' },
	lich: { url: '/assets/spr_undead_02.webp' },
	wraith: { url: '/assets/spr_undead_03.webp' },
	drowned: { url: '/assets/spr_undead_04.webp' },
	necromancer: { url: '/assets/spr_undead_08.webp' },
	vampire_lord: { url: '/assets/spr_undead_12.webp' },
	orc: { url: '/assets/spr_brute_01.webp' },
	goblin: { url: '/assets/spr_brute_02.webp' },
	ogre: { url: '/assets/spr_brute_03.webp' },
	minotaur: { url: '/assets/spr_brute_04.webp' },
	frostgiant: { url: '/assets/spr_brute_05.webp' },
	golem: { url: '/assets/spr_brute_06.webp' },
	field_boss: { url: '/assets/spr_hero_07.webp' },
	invader: { url: '/assets/spr_hero_15.webp' },
	assassin: { url: '/assets/spr_hero_04.webp' },
	wyvern: { url: '/assets/spr_beast_02.webp' },
	drake: { url: '/assets/spr_beast_03.webp' },
	harpy: { url: '/assets/spr_beast_04.webp' },
	gargoyle: { url: '/assets/spr_beast_05.webp' },
	phoenix: { url: '/assets/spr_beast_06.webp' },
	imp: { url: '/assets/spr_beast_07.webp' },
	void_horror: { url: '/assets/spr_beast_08.webp' },
	spider: { url: '/assets/spr_beast_13.webp' },
	wolf: { url: '/assets/spr_beast_14.webp' },
};

function chromaKeyToCanvas(img: HTMLImageElement, target: HTMLCanvasElement, hueShift = 0, flip = false, bright = 1) {
	const w = img.width;
	const h = img.height;
	target.width = w;
	target.height = h;
	const g = target.getContext('2d')!;
	g.clearRect(0, 0, w, h);
	if (flip) {
		g.save();
		g.translate(w, 0);
		g.scale(-1, 1);
		g.drawImage(img, 0, 0);
		g.restore();
	} else {
		g.drawImage(img, 0, 0);
	}
	const data = g.getImageData(0, 0, w, h);
	const d = data.data;
	const idxOf = (x: number, y: number) => (y * w + x) * 4;
	const cs = [idxOf(2, 2), idxOf(w - 3, 2), idxOf(2, h - 3), idxOf(w - 3, h - 3)];
	const br = Math.round(cs.reduce((a, i) => a + d[i], 0) / 4);
	const bg = Math.round(cs.reduce((a, i) => a + d[i + 1], 0) / 4);
	const bb = Math.round(cs.reduce((a, i) => a + d[i + 2], 0) / 4);

	const isBg = (i: number) => {
		const r = d[i], gr = d[i + 1], b = d[i + 2];
		const dist = Math.abs(r - br) + Math.abs(gr - bg) + Math.abs(b - bb);
		const magDom = r > 125 && b > 125 && gr < Math.min(r, b) - 42;
		return dist < 130 || magDom;
	};

	const vis = new Uint8Array(w * h);
	const q: number[] = [];
	const push = (x: number, y: number) => {
		const p = y * w + x;
		if (vis[p]) return;
		if (isBg(p * 4)) {
			vis[p] = 1;
			q.push(p);
		}
	};
	for (let x = 0; x < w; x++) {
		push(x, 0);
		push(x, h - 1);
	}
	for (let y = 0; y < h; y++) {
		push(0, y);
		push(w - 1, y);
	}
	for (let qi = 0; qi < q.length; qi++) {
		const p = q[qi];
		d[p * 4 + 3] = 0;
		const x = p % w;
		const y = (p / w) | 0;
		if (x > 0) push(x - 1, y);
		if (x < w - 1) push(x + 1, y);
		if (y > 0) push(x, y - 1);
		if (y < h - 1) push(x, y + 1);
	}
	// Also clear enclosed interior magenta pockets (e.g. between limbs/weapons)
	for (let i = 0; i < d.length; i += 4) {
		if (d[i + 3] === 0) continue;
		const r = d[i], gr = d[i + 1], b = d[i + 2];
		if (r > 155 && b > 155 && gr < Math.min(r, b) - 55) {
			d[i + 3] = 0;
		}
	}
	// Two-pass edge despill & fringe cleanup to eliminate pink halos
	for (let pass = 0; pass < 2; pass++) {
		for (let y = 1; y < h - 1; y++) {
			for (let x = 1; x < w - 1; x++) {
				const i = (y * w + x) * 4;
				if (d[i + 3] === 0) continue;
				const adj = d[i - 4 + 3] === 0 || d[i + 4 + 3] === 0 || d[i - w * 4 + 3] === 0 || d[i + w * 4 + 3] === 0;
				if (adj) {
					if (d[i] > d[i + 1] + 22 && d[i + 2] > d[i + 1] + 22) {
						if (pass === 0 && d[i] > 130 && d[i + 2] > 130 && d[i + 1] < 95) {
							d[i + 3] = 0;
						} else {
							d[i] = Math.min(d[i], d[i + 1] + 10);
							d[i + 2] = Math.min(d[i + 2], d[i + 1] + 10);
						}
					}
				}
			}
		}
	}
	g.putImageData(data, 0, 0);
	if (hueShift || bright !== 1) {
		const tmp = document.createElement('canvas');
		tmp.width = w;
		tmp.height = h;
		const tg = tmp.getContext('2d')!;
		tg.filter = `${hueShift ? `hue-rotate(${hueShift}deg) ` : ''}${bright !== 1 ? `brightness(${bright})` : ''}`.trim();
		tg.drawImage(target, 0, 0);
		g.clearRect(0, 0, w, h);
		g.drawImage(tmp, 0, 0);
	}
}

const seqUrls = (prefix: string, n: number) =>
	Array.from({ length: n }, (_, i) => `/assets/${prefix}_${String(i + 1).padStart(2, '0')}.webp`);

const NB_BRUTES = seqUrls('spr_brute', 16);
const NB_UNDEAD = seqUrls('spr_undead', 16);
const NB_BEASTS = seqUrls('spr_beast', 32);
const NB_HEROES = seqUrls('spr_hero', 16);

const NB_SPR_MASTERS: Record<string, string[]> = {
	human: ['/assets/spr_villager.webp', ...NB_HEROES],
	guard: NB_HEROES,
	mage: [NB_HEROES[4], NB_HEROES[12], NB_HEROES[13], NB_UNDEAD[1], NB_UNDEAD[7], NB_UNDEAD[14]],
	undead: NB_UNDEAD,
	orc: NB_BRUTES,
	dragon: NB_BEASTS,
	monster: [...NB_BRUTES, ...NB_UNDEAD, ...NB_BEASTS],
};

/** one painting in one livery; `nbspr:` and `art:` names both come down to this */
/** paintings with their backdrop removed and brought to the game's grain, one per file and facing */
const cutOuts = new Map<string, HTMLCanvasElement>();
function cutOut(url: string, img: HTMLImageElement, mirror: boolean, hd = false): HTMLCanvasElement {
	const key = `${url}|${mirror}|${pixelLook()}|${hd}`;
	let c = cutOuts.get(key);
	if (c) return c;
	c = document.createElement('canvas');
	chromaKeyToCanvas(img, c, 0, mirror, 1);
	pixelate(c, true, hd ? ART_SIZE_HD : ART_SIZE);
	// bounded by the number of painting files, twice over
	if (cutOuts.size > 400) cutOuts.delete(cutOuts.keys().next().value!);
	cutOuts.set(key, c);
	return c;
}

function paintedTex(key: string, url: string, livery: Livery, marks?: string): THREE.CanvasTexture {
	const hit = painted.get(key);
	if (hit) return hit;
	const c = document.createElement('canvas');
	c.width = c.height = 32;
	draw.villager(c.getContext('2d')!);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	painted.set(key, t);
	whenArt(url, (img) => {
		// the painting is cut out once; each livery only recolours a copy of the result
		const m = parseMarks(marks);
		const base = cutOut(url, img, livery.mirror, m.hd);
		c.width = base.width;
		c.height = base.height;
		c.getContext('2d')!.drawImage(base, 0, 0);
		recolour(c, livery, m.skin);
		drawParts(c, m.parts, hash(key));
		if (m.theme) themeTint(c, m.theme);
		if (m.ground) setOnGround(c);
		t.magFilter = pixelLook() ? THREE.NearestFilter : THREE.LinearFilter;
		t.minFilter = THREE.LinearMipmapLinearFilter;
		// the stand-in is smaller than the art, and an uploaded picture cannot change size
		t.dispose();
		t.needsUpdate = true;
	});
	return t;
}

/** every seed picks a painting of the category and a livery for it */
function makeNbSpriteVariant(key: string, cat: string, seed: number): THREE.CanvasTexture {
	const pool = NB_SPR_MASTERS[cat] ?? NB_SPR_MASTERS.monster;
	const n = Math.abs(seed);
	return paintedTex(key, pool[n % pool.length], liveryOf(Math.floor(n / pool.length) + (n >>> 3)));
}

/** how much of a body painting, from the collar down, sits above the belt */
const BODY_KEEP = 0.64;

/** a doll part with its backdrop removed and cropped to what is drawn, one per file */
const dollPieces = new Map<string, HTMLCanvasElement>();
function dollPiece(url: string, img: HTMLImageElement, keepTop = 1): HTMLCanvasElement {
	let c = dollPieces.get(url);
	if (c) return c;
	const full = document.createElement('canvas');
	chromaKeyToCanvas(img, full, 0, false, 1);
	const d = full.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, full.width, full.height).data;
	let x0 = full.width, x1 = -1, y0 = full.height, y1 = -1;
	for (let y = 0; y < full.height; y++)
		for (let x = 0; x < full.width; x++) {
			if (d[(y * full.width + x) * 4 + 3] < 128) continue;
			if (x < x0) x0 = x;
			if (x > x1) x1 = x;
			if (y < y0) y0 = y;
			if (y > y1) y1 = y;
		}
	c = document.createElement('canvas');
	if (x1 < 0) c.width = c.height = 1;
	else {
		c.width = x1 - x0 + 1;
		// bodies were painted down to the boots: only the part above the belt is kept
		c.height = Math.max(1, Math.round((y1 - y0 + 1) * keepTop));
		c.getContext('2d')!.drawImage(full, -x0, -y0);
	}
	// bounded by the number of part files
	if (dollPieces.size > 120) dollPieces.delete(dollPieces.keys().next().value!);
	dollPieces.set(url, c);
	return c;
}

/** every picture at `urls`, handed over together */
function whenAllArt(urls: string[], use: (imgs: HTMLImageElement[]) => void) {
	const got: HTMLImageElement[] = [];
	let left = urls.length;
	urls.forEach((u, i) =>
		whenArt(u, (img) => {
			got[i] = img;
			if (--left === 0) use(got);
		}),
	);
}

/** stacks a doll's parts on a canvas: legs on the ground, the body on the legs, the head on the body, the thing in hand */
export function drawDoll(c: HTMLCanvasElement, name: string, done: () => void) {
	const s = parseDoll(name);
	const urls = [partUrl('legs', s.legs), partUrl('body', s.body), partUrl('head', s.head), ...(s.item ? [partUrl('item', s.item)] : [])];
	whenAllArt(urls, (imgs) => {
		const [legs, body, head, item] = imgs.map((img, i) => dollPiece(urls[i], img, i === 1 ? BODY_KEEP : 1));
		const N = 128;
		c.width = c.height = N;
		const g = c.getContext('2d')!;
		g.clearRect(0, 0, N, N);
		// children carry a bigger head on a shorter frame
		const kid = s.age === 0;
		const H = 116;
		const fit = (p: HTMLCanvasElement, h: number, maxW: number) => {
			const k = Math.min(h / p.height, maxW / p.width);
			return { w: p.width * k, h: p.height * k };
		};
		const tinted = (p: HTMLCanvasElement, tone: number) => {
			const t = document.createElement('canvas');
			t.width = p.width;
			t.height = p.height;
			t.getContext('2d')!.drawImage(p, 0, 0);
			recolour(t, liveryOf(tone * 2), true);
			return t;
		};
		const L = fit(legs, H * (kid ? 0.36 : 0.42), N * 0.5 * s.wide);
		const B = fit(body, H * (kid ? 0.34 : 0.36), N * 0.66 * s.wide);
		const He = fit(head, H * (kid ? 0.34 : 0.26), N * 0.42);
		const cx = N / 2;
		const ground = N - 2;
		const legTop = ground - L.h;
		const bodyTop = legTop + Math.max(H * 0.04, L.h * 0.12) - B.h;
		const headTop = bodyTop + H * 0.05 - He.h;
		// a little room is left above the head: drop everything when the stack runs high
		const lift = Math.min(0, headTop - 2);
		g.imageSmoothingQuality = 'high';
		g.drawImage(tinted(legs, s.legTone), cx - (L.w * s.wide) / 2, legTop - lift, L.w * s.wide, L.h);
		g.drawImage(tinted(body, s.bodyTone), cx - (B.w * s.wide) / 2, bodyTop - lift, B.w * s.wide, B.h);
		g.drawImage(head, cx - He.w / 2, headTop - lift, He.w, He.h);
		if (item) {
			// items keep the size they were painted at against their cell: a spear stands taller than a mug
			const I = fit(item, H * 0.62 * (item.height / imgs[3].height), N * 0.34);
			// held in the right hand, which hangs at the bottom of the body by its outer edge
			const handX = cx + (B.w * s.wide) / 2 - 3;
			const handY = bodyTop - lift + B.h - 4;
			const y = Math.min(ground - I.h, handY - I.h * 0.62);
			g.drawImage(item, Math.min(N - I.w, handX - I.w / 2), y, I.w, I.h);
		}
		if (s.mirror) {
			const f = document.createElement('canvas');
			f.width = f.height = N;
			f.getContext('2d')!.drawImage(c, 0, 0);
			g.clearRect(0, 0, N, N);
			g.save();
			g.translate(N, 0);
			g.scale(-1, 1);
			g.drawImage(f, 0, 0);
			g.restore();
		}
		pixelate(c, true, ART_SIZE);
		done();
	});
}

/**
 * A painted piece of flora for the atlas: `cut:<file>:<b|c>` is the painting cut out, cropped and fitted into a
 * square, standing on its bottom edge (`b`, trunks and plants) or in the middle (`c`, crowns). Clear until loaded.
 */
const cutTexes = new Map<string, THREE.CanvasTexture>();
export function cutoutTex(name: string): THREE.CanvasTexture {
	let t = cutTexes.get(name);
	if (t) return t;
	const [, file, align] = name.split(':');
	const c = document.createElement('canvas');
	c.width = c.height = ART_SIZE;
	t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	cutTexes.set(name, t);
	const url = `/assets/${file}.webp`;
	const tex = t;
	whenArt(url, (img) => {
		const p = dollPiece(url, img);
		const N = 128;
		const k = Math.min(N / p.width, N / p.height);
		const w = p.width * k;
		const h = p.height * k;
		c.width = c.height = N;
		const g = c.getContext('2d')!;
		g.imageSmoothingQuality = 'high';
		g.drawImage(p, (N - w) / 2, align === 'c' ? (N - h) / 2 : N - h, w, h);
		pixelate(c, true, ART_SIZE);
		// the outline was resized against the magenta backdrop and kept a purple cast: turn it back to ink
		const data = g.getImageData(0, 0, c.width, c.height);
		const d = data.data;
		for (let i = 0; i < d.length; i += 4) {
			if (d[i + 3] && d[i] - d[i + 1] > 22 && d[i + 2] - d[i + 1] > 22) {
				const v = Math.min(60, d[i + 1]);
				d[i] = v + 8;
				d[i + 1] = v + 4;
				d[i + 2] = v;
			}
		}
		g.putImageData(data, 0, 0);
		tex.needsUpdate = true;
	});
	return t;
}

function dollTex(name: string): THREE.CanvasTexture {
	const hit = painted.get(name);
	if (hit) return hit;
	const c = document.createElement('canvas');
	c.width = c.height = 32;
	draw.villager(c.getContext('2d')!);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	painted.set(name, t);
	drawDoll(c, name, () => {
		t.magFilter = pixelLook() ? THREE.NearestFilter : THREE.LinearFilter;
		t.minFilter = THREE.LinearMipmapLinearFilter;
		t.dispose();
		t.needsUpdate = true;
	});
	return t;
}

/** every painting file a creature or person can be drawn from, as `spr_...` names */
export const ART_FILES = () => [...new Set([...Object.values(NB_SPR_MASTERS).flat(), ...Object.values(FILE_SPRITE_MAP).map((f) => f.url), ...seqUrls('spr_boss', 16), ...seqUrls('spr_prop', 16), ...seqUrls('spr_folk', 80)])].map((u) => u.replace('/assets/', '').replace('.webp', '')).sort();

/** opaque pixels a cut-out still shows in magenta or pink: the backdrop not fully keyed out */
export function pinkLeft(c: HTMLCanvasElement): number {
	const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
	let n = 0;
	for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i] > 150 && d[i + 2] > 120 && d[i + 1] < Math.min(d[i], d[i + 2]) - 50) n++;
	return n;
}

/** for the gallery: one painting cut out in one livery with the given marks, and its plain cut-out */
export function artPreview(file: string, livery: number, marks: string | undefined, use: (c: HTMLCanvasElement, plain: HTMLCanvasElement) => void) {
	const url = `/assets/${file}.webp`;
	whenArt(url, (img) => {
		const l = liveryOf(livery);
		const m = parseMarks(marks);
		const plain = cutOut(url, img, l.mirror, m.hd);
		const c = document.createElement('canvas');
		c.width = plain.width;
		c.height = plain.height;
		c.getContext('2d')!.drawImage(plain, 0, 0);
		recolour(c, l, m.skin);
		drawParts(c, m.parts, hash(`art:${file}:${livery}:${marks ?? ''}`));
		if (m.theme) themeTint(c, m.theme);
		use(c, plain);
	});
}

/** a townsperson seen from behind: the face painted over with what crowns the head */
export function backView(front: THREE.Texture): THREE.Texture {
	const src = front.image as HTMLCanvasElement;
	const made = backs.get(front.uuid);
	if (made && made.version === front.version) return made.tex;
	made?.tex.dispose();
	const c = document.createElement('canvas');
	c.width = src.width;
	c.height = src.height;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.drawImage(src, 0, 0);
	const img = g.getImageData(0, 0, c.width, c.height);
	const alpha = new Uint8Array(c.width * c.height);
	for (let i = 0; i < alpha.length; i++) alpha[i] = img.data[i * 4 + 3];
	const head = headBox(alpha, c.width, c.height);
	let top = 0;
	while (top < c.height - 1 && !alpha.subarray(top * c.width, (top + 1) * c.width).some((a) => a > 40)) top++;
	const hairRows = Math.max(2, Math.round(head.size * 0.3));
	for (let x = 0; x < c.width; x++) {
		// each column takes its own hair or hat colour down over the face
		let hair = -1;
		for (let y = top; y < top + hairRows && hair < 0; y++) if (alpha[y * c.width + x] > 40) hair = (y * c.width + x) * 4;
		if (hair < 0 || Math.abs(x - (head.x + head.size / 2)) > head.size * 0.36) continue;
		for (let y = top + hairRows; y < top + head.size * 0.72; y++) {
			const o = (y * c.width + x) * 4;
			if (img.data[o + 3] < 40) continue;
			const shade = (x + y) % 3 ? 0.92 : 0.8;
			for (let k = 0; k < 3; k++) img.data[o + k] = img.data[hair + k] * shade;
		}
	}
	g.putImageData(img, 0, 0);
	const tex = new THREE.CanvasTexture(c);
	tex.magFilter = front.magFilter;
	tex.minFilter = front.minFilter;
	tex.colorSpace = THREE.SRGBColorSpace;
	backs.set(front.uuid, { tex, version: front.version });
	return tex;
}
const backs = new Map<string, { tex: THREE.CanvasTexture; version: number }>();

export const FILE_SPRITES = () => Object.keys(FILE_SPRITE_MAP);
export const SPRITE_MASTER_URLS = () => Object.values(NB_SPR_MASTERS).flat();

export function spriteTex(name: string): THREE.CanvasTexture {
	if (name.startsWith('nbspr:')) {
		const [, cat, seedStr] = name.split(':');
		return makeNbSpriteVariant(name, cat || 'human', Number(seedStr ?? 1));
	}
	if (name.startsWith('nms:')) {
		const parts = name.split(':');
		const seed = Math.abs(Number(parts[2] ?? 1));
		return makeNbSpriteVariant(`nbspr:monster:${seed % 768}`, 'monster', seed % 768);
	}
	if (name.startsWith('pp:')) return folkTex(name);
	if (name.startsWith('doll:')) return dollTex(name);
	if (name.startsWith('art:')) {
		const [, file, livery, marks] = name.split(':');
		return paintedTex(name, `/assets/${file}.webp`, liveryOf(Number(livery)), marks);
	}
	if (name.startsWith('dm:')) {
		const [, stage, gore, ...rest] = name.split(':');
		const base = rest.join(':');
		return woundTex(name, spriteTex(base), Number(stage), hash(base, Number(stage)), `#${gore}`);
	}
	if (name.startsWith('mv:')) {
		const [, form, ...rest] = name.split(':');
		const base = rest.join(':');
		return formTex(name, spriteTex(base), hash(base, Number(form)));
	}
	if (name.startsWith('ph:')) {
		const parts = name.split(':');
		return procHumanoidTex(Number(parts[2] ?? 1), (parts[1] || 'fantasy') as GenreId);
	}
	let t = cache.get(name);
	if (t) return t;
	const c = document.createElement('canvas');
	c.width = c.height = 32;
	const g = c.getContext('2d')!;
	(draw[name] ?? draw.rat)(g);
	t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.NearestFilter;
	t.colorSpace = THREE.SRGBColorSpace;
	cache.set(name, t);

	const spec = FILE_SPRITE_MAP[name];
	if (spec) {
		whenArt(spec.url, (img) => {
			chromaKeyToCanvas(img, c, spec.hueShift ?? 0, !!spec.flip, spec.bright ?? 1);
			pixelate(c, true);
			t!.magFilter = pixelLook() ? THREE.NearestFilter : THREE.LinearFilter;
			t!.minFilter = THREE.LinearMipmapLinearFilter;
			t!.dispose();
			t!.needsUpdate = true;
		});
	}
	return t;
}
