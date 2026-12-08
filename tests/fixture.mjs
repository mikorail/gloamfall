/** a very small hand-written world in the export's shape */
export function tinyWorld() {
	const w = 20;
	const h = 12;
	const cells = w * h;
	return {
		name: 'Testland',
		seed: 'test:1',
		genre: 'fantasy',
		w,
		h,
		biome: new Array(cells).fill(6),
		height: new Array(cells).fill(30),
		road: new Array(cells).fill(0),
		river: new Array(cells).fill(0),
		state: new Array(cells).fill(1),
		burgs: [
			{ id: 1, name: 'Aster', kind: 'City', layer: 'surface', state: 1, culture: 1, pop: 30, capital: true, alive: true, p: 45 },
			{ id: 2, name: 'Birch', kind: 'Village', layer: 'surface', state: 1, culture: 1, pop: 1.2, alive: true, p: 130 },
			{ id: 3, name: 'Cinder', kind: 'Ruin', layer: 'surface', state: 1, culture: 1, pop: 0, alive: false, p: 90 },
		],
		states: [{ id: 1, name: 'Asterlund', form: 'Kingdom', ruler: 'Ode', culture: 1, religion: 1, alive: true, wars: [] }],
		cultures: [
			{
				id: 1,
				name: 'Asterfolk',
				species: 'human',
				given: ['Ode', 'Una'],
				food: 'bread and cheese',
				pack: {
					voice: { greet: ['Hail, {title} {name}, welcome to {town}.'], farewell: ['Go well.'], proverbs: ['Waste nothing.'], gossip: ['They say'], barks: { market: ['Bread in {town}!'] } },
					customs: {
						taboos: [{ text: 'Never mock {faith}.' }],
						rites: [{ id: 'funeral', name: 'Lamp Wake', steps: ['A keeper of {faith} lights a lamp.', 'It is put out.'] }],
					},
					material: { cuisine: { dishes: [{ name: 'Aster pie', tag: 'nonsense' }], drinks: ['small beer'] }, games: [{ name: 'Nine dice', rule: 'Roll and call.' }] },
					literature: { works: [{ title: 'Of Aster', author: 'Ode', form: 'epic', lines: ['One.', 'Two.', 'Three.', 'Four.', 'Five.'] }] },
					lang: { phrases: [{ say: 'Ya to', gloss: 'Good day. (day good)', use: 'greet' }] },
				},
			},
		],
		religions: [{ id: 1, name: 'The Lamp', deity: 'Sol', lore: { prayers: ['Light {name} home.'], scripture: { title: 'Wick Book', excerpts: ['Burn slow.'] }, holyDays: [{ name: 'First Flame', month: 0, rite: 'Lamps are lit.' }] } }],
		people: [{ id: 7, name: 'Una', role: 'ruler', burg: 1, culture: 1, religion: 1, alive: true, voice: { quirks: ['Counts on fingers.'], topic: 'the debts of {realm}' } }],
		events: [{ y: 3, kind: 'war', text: 'Aster raised its walls.', p: 45, st: 1 }],
		outlaws: [{ burg: 2, kind: 'bandit', name: 'Birch Outlaw Lair', strength: 25, p: 150 }],
	};
}
