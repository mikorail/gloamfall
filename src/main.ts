import { Game } from './game';
import { warmArt } from './warm';

(window as unknown as { game: Game }).game = new Game();
warmArt();
if (localStorage.getItem('gloamfall.keysShut')) document.getElementById('keys')?.classList.add('shut');
