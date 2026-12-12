// Screenshot scenes behind ?shot=start|encounter|return|end. Each stages a
// real moment of this game — same world-building, same rules state — so the
// four screenshots show what the brief asks for: the quest and its true
// clue, an ordinary encounter with a real tactical choice, the pass changed
// on the way back, and the run's end with its outcome.
import { say } from './rules.js';
import { spawnEnemy } from './world.js';

function clearFoes(region) {
  region.enemies = [];
}

function stageEncounter(game) {
  // Region 4, the Scree Stair: an ordinary fight, three ways to play it.
  game.regionIndex = 3;
  const region = game.regions[3];
  clearFoes(region);
  const p = game.player;
  p.x = 22; p.y = 10; p.hp = 21; p.stamina = 7; p.hunger = 64;
  p.weapon = 'axe'; p.armor = 'cloak'; p.tool = 'rope';
  p.pack = ['ration', 'salve', 'spear', 'antidote'];
  p.stones = 2; p.kills = 5; p.deepest = 4;
  game.turn = 87;
  game.quest.clueFound = true;
  region.tiles[10][22] = '^'; // the player holds high scree
  region.tiles[9][20] = 'T'; region.tiles[11][20] = 'T';
  region.tiles[11][24] = '"'; region.tiles[9][25] = '"';
  const brute = spawnEnemy(region, 'brute', 24, 10, 1);
  brute.hp = 11;
  const archer = spawnEnemy(region, 'archer', 29, 6, 1);
  archer.state = 'aiming';
  spawnEnemy(region, 'goblin', 19, 13, 1);
  game.phase = 'play';
  game.log = [];
  say(game, 'Region 4 of 9 — Scree Stair. An armoured brute holds the stair.', 'warn');
  say(game, 'You hold high scree (^ +1) with a climbing axe that pierces armour.', 'good');
  say(game, 'The archer is aiming: strike the brute, shove it downhill (F), or break sight behind pine T?', 'warn');
}

function stageReturn(game) {
  // Quest done; the walk home through a pass that has changed.
  game.quest.kind = 'relic';
  game.quest.clueText = '“The relic sleeps in Region 9, under guard. ' +
    'It is heavy: eat before the walk home, and fear the storm that follows.”';
  game.quest.done = true;
  game.quest.clueFound = true;
  game.storm = true;
  game.banner = '⚠ PASS CHANGED';
  for (const region of game.regions) {
    region.changed = true;
    region.weather = ['snowstorm', 'flooded streams', 'rockfall', 'night wind'][region.index % 4];
  }
  game.regionIndex = 4; // the Howling Cut, heading west
  const region = game.regions[4];
  clearFoes(region);
  const p = game.player;
  p.x = 24; p.y = 8; p.hp = 14; p.stamina = 4; p.hunger = 31; // on the chasm bridge, heading west
  p.weapon = 'spear'; p.armor = 'mail'; p.tool = 'rope';
  p.pack = ['ration', 'salve', 'cloak'];
  p.carryingRelic = true; p.kills = 11; p.deepest = 9;
  game.turn = 214;
  for (const [x, y] of [[26, 7], [27, 7], [34, 13], [18, 6], [15, 14], [38, 8]]) {
    if (region.tiles[y][x] === '.') region.tiles[y][x] = '%';
  }
  const hunter = spawnEnemy(region, 'hunter', 23, 8, 1);
  hunter.hp = 8;
  spawnEnemy(region, 'wolf', 31, 12, 1);
  game.phase = 'play';
  game.log = [];
  say(game, 'Quest done — you carry the relic west through the changed pass.', 'good');
  say(game, 'Rockfall (%) and a storm hunter block the bridge road home.', 'warn');
  say(game, 'Rope crosses the chasm anywhere; mail anchors you against the wind.', 'warn');
}

function stageEnd(game) {
  game.quest.done = true;
  game.quest.clueFound = true;
  game.regionIndex = 0;
  const p = game.player;
  p.x = 3; p.y = game.regions[0].westY; p.hp = 9; p.hunger = 18;
  p.weapon = 'axe'; p.armor = 'mail'; p.tool = 'rope';
  p.pack = ['salve'];
  p.carryingRelic = game.quest.kind === 'relic';
  p.kills = 14; p.deepest = 9;
  game.turn = 263;
  game.phase = 'won';
  game.outcome = 'You came down out of the pass with the quest done and your life your own.';
  game.log = [];
  say(game, 'Home. The mountain called; you answered and returned.', 'good');
}

/** Put `game` into the named screenshot scene. Unknown names mean start. */
export function stageShot(name, game) {
  if (name === 'encounter') stageEncounter(game);
  else if (name === 'return') stageReturn(game);
  else if (name === 'end') stageEnd(game);
  else game.phase = 'title';
}
