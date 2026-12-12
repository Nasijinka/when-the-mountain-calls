// Boot: read ?seed= (the same seed always deals the same mountain), build
// the game, wire keyboard/mouse to the rules, and redraw after every turn.
// ?shot=start|encounter|return|end stages a screenshot scene instead and
// sets window.__shotReady once it has painted.
import { createGame, act, regionOf, say } from './rules.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam !== null && seedParam !== ''
  ? seedParam
  : String(Math.floor(Math.random() * 900000) + 100000);

let game = createGame(seed);
const renderer = createRenderer({
  map: document.getElementById('map'),
  seedline: document.getElementById('seedline'),
  banner: document.getElementById('banner'),
  quest: document.getElementById('questcard'),
  stats: document.getElementById('stats'),
  gear: document.getElementById('gear'),
  foes: document.getElementById('foes'),
  log: document.getElementById('log'),
  choices: document.getElementById('choices'),
  overlay: document.getElementById('overlay'),
  sheet: document.getElementById('sheet'),
});

function draw() {
  renderer.draw(game);
}

function restart(nextSeed) {
  game = createGame(nextSeed);
  game.phase = 'play';
  const url = new URL(window.location.href);
  url.searchParams.set('seed', String(nextSeed));
  url.searchParams.delete('shot');
  window.history.replaceState(null, '', url);
  draw();
}

function command(name) {
  if (name === 'confirm' || name === 'confirm-or-wait') {
    if (game.phase === 'title') { game.phase = 'play'; draw(); }
    else if (game.phase === 'help') { game.phase = 'play'; draw(); }
    else if (game.phase === 'dead' || game.phase === 'won') {
      restart(String(Math.floor(Math.random() * 900000) + 100000));
    } else if (name === 'confirm-or-wait') {
      act(game, { type: 'wait' });
      draw();
    }
  } else if (name === 'help') {
    if (game.phase === 'play') { game.phase = 'help'; draw(); }
    else if (game.phase === 'help') { game.phase = 'play'; draw(); }
  } else if (name === 'escape') {
    if (game.phase === 'help') { game.phase = 'play'; draw(); }
    else draw();
  } else if (name === 'new-seed') {
    restart(String(Math.floor(Math.random() * 900000) + 100000));
  } else if (name === 'retry') {
    restart(game.seed);
  }
}

createInput(document.getElementById('map'), {
  getMode: () => game.mode,
  setMode: (mode) => {
    if (game.phase !== 'play') return;
    game.mode = mode;
    if (mode === 'shove') say(game, 'Shove: which way? (F again is not needed — a direction looses it.)', '');
    draw();
  },
  onAction: (action) => {
    if (game.phase === 'title') { game.phase = 'play'; }
    if (game.phase !== 'play') return;
    act(game, action);
    draw();
  },
  onCommand: command,
  onTile: (x, y) => {
    if (game.phase === 'title') { game.phase = 'play'; draw(); return; }
    if (game.phase !== 'play') return;
    const p = game.player;
    const dx = Math.sign(x - p.x);
    const dy = Math.sign(y - p.y);
    if (dx === 0 && dy === 0) act(game, { type: 'take' });
    else act(game, { type: 'move', dx, dy });
    draw();
  },
});

// Region 1 is home ground: show it whole behind the title sheet.
game.regions[0].visited = true;
void regionOf;

const shot = params.get('shot');
if (shot) {
  stageShot(shot, game);
  draw();
  requestAnimationFrame(() => {
    draw();
    window.__shotReady = true;
  });
} else {
  draw();
}
