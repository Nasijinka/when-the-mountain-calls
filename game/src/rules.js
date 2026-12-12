// The rules of the pass: one keyboard turn at a time. Every ordinary
// encounter is a choice — terrain, gear, telegraphed enemy intents and a
// small pack mean the same goblin is a different problem on scree, in
// grass, beside a stream, or with a thief already holding your dinner.
import { MAP_W, MAP_H, TERRAIN, GEAR } from './data.js';
import { buildWorld, spawnEnemy } from './world.js';

export function createGame(seed) {
  const game = buildWorld(seed);
  say(game, `Seed ${game.seed}. Nine regions lie east. One quest waits at the far end.`, 'warn');
  say(game, 'Find the cairn (C) early — its clue is always true.', '');
  return game;
}

export const regionOf = (game) => game.regions[game.regionIndex];
export const tileAt = (region, x, y) =>
  x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? '#' : region.tiles[y][x];
export const foeAt = (region, x, y) => region.enemies.find((e) => e.x === x && e.y === y);
const dist = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

export function say(game, text, kind = '') {
  game.log.push({ text, kind });
  if (game.log.length > 40) game.log.shift();
}

/** Straight-line sight; rock and pines block it, grass only hides you. */
export function lineOfSight(region, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i += 1) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (TERRAIN[tileAt(region, x, y)]?.blocksSight) return false;
  }
  return true;
}

function playerHidden(game) {
  const p = game.player;
  const t = tileAt(regionOf(game), p.x, p.y);
  if (t === '"') return true;
  if (p.armor === 'cloak' && (t === 'T' || t === '"')) return true;
  return false;
}

function canSeePlayer(game, foe) {
  const p = game.player;
  const d = dist(foe.x, foe.y, p.x, p.y);
  if (d > 9) return false;
  if (playerHidden(game) && d > 1) return false;
  return lineOfSight(regionOf(game), foe.x, foe.y, p.x, p.y);
}

/** Where the player may stand, given the gear on their back. */
function passable(game, region, x, y) {
  const t = tileAt(region, x, y);
  const info = TERRAIN[t];
  if (!info || info.solid) return false;
  if (info.chasm && game.player.tool !== 'rope') return false;
  return true;
}

function foePassable(region, x, y) {
  const info = TERRAIN[tileAt(region, x, y)];
  return info && !info.solid && !info.chasm;
}

/** BFS next step from (x,y) toward (tx,ty); null when there is no way. */
function stepToward(region, x, y, tx, ty, passFn) {
  if (x === tx && y === ty) return null;
  const prev = new Map([[x + ',' + y, null]]);
  const queue = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy, k = nx + ',' + ny;
      if (prev.has(k) || !passFn(nx, ny)) continue;
      if (foeAt(region, nx, ny) && !(nx === tx && ny === ty)) continue;
      prev.set(k, [cx, cy]);
      if (nx === tx && ny === ty) {
        let cur = [nx, ny];
        while (prev.get(cur[0] + ',' + cur[1]) &&
               !(prev.get(cur[0] + ',' + cur[1])[0] === x && prev.get(cur[0] + ',' + cur[1])[1] === y)) {
          cur = prev.get(cur[0] + ',' + cur[1]);
        }
        return { x: cur[0], y: cur[1] };
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

function hurtPlayer(game, amount, source) {
  const p = game.player;
  const armor = GEAR[p.armor]?.armor ?? 0;
  const taken = Math.max(0, amount - armor);
  p.hp -= taken;
  say(game, `${source} hits you for ${taken}${armor ? ` (armour stopped ${amount - taken})` : ''}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`, 'bad');
  if (p.hp <= 0) die(game, source);
}

function die(game, source) {
  game.phase = 'dead';
  game.outcome = `Slain by ${source} in Region ${game.regionIndex + 1}, ${regionOf(game).def.name}.`;
  say(game, 'Death ends the run. The mountain keeps what it catches.', 'bad');
}

function hurtFoe(game, foe, amount, how) {
  const dealt = Math.max(1, amount - foe.armor);
  foe.hp -= dealt;
  say(game, `${how} — ${foe.name} takes ${dealt}${foe.armor ? ` (armour ${foe.armor})` : ''}. (${Math.max(0, foe.hp)}/${foe.maxHp})`, 'good');
  if (foe.hp <= 0) {
    const region = regionOf(game);
    region.enemies = region.enemies.filter((e) => e !== foe);
    game.player.kills += 1;
    say(game, `The ${foe.name} falls.`, 'good');
    if (foe.stolen) {
      region.items.push({ id: 'ration', x: foe.x, y: foe.y });
      say(game, 'Your stolen ration drops in the snow. G takes it back.', 'warn');
    }
    if (foe.kind === 'beast') completeQuest(game, 'The Beast is driven out — its howl fades down the pass.');
    if (game.rng.chance(0.35)) region.items.push({ id: game.rng.pick(['ration', 'salve', 'stones']), x: foe.x, y: foe.y });
  }
}

/** The moment the quest is done, the pass turns against the walk home. */
function completeQuest(game, text) {
  if (game.quest.done) return;
  game.quest.done = true;
  game.storm = true;
  game.banner = '⚠ PASS CHANGED';
  say(game, text, 'good');
  say(game, 'Wind rises. Behind you the pass changes: now get home west, alive.', 'warn');
  for (const region of game.regions) {
    region.changed = true;
    region.weather = ['snowstorm', 'flooded streams', 'rockfall', 'night wind'][region.index % 4];
    for (const foe of region.enemies) { foe.hp += 2; foe.maxHp += 2; foe.dmg += 1; }
    // Floodwater spreads; rockfall drops — but never seals a trail shut.
    for (let n = 0; n < 14; n += 1) {
      const x = game.rng.int(2, MAP_W - 3), y = game.rng.int(2, MAP_H - 3);
      const t = region.tiles[y][x];
      if (t === '.' && game.rng.chance(0.5)) {
        region.tiles[y][x] = '%';
        if (!stepToward(region, 1, region.westY, MAP_W - 2, region.eastY,
                        (px, py) => foePassable(region, px, py))) region.tiles[y][x] = '.';
      } else if (t === '~') {
        region.tiles[y][x] = '~';
      }
    }
    if (region.index < 8) { // hunters wait on the road home
      const spot = { x: game.rng.int(10, MAP_W - 8), y: game.rng.int(3, MAP_H - 4) };
      if (foePassable(region, spot.x, spot.y) && !foeAt(region, spot.x, spot.y)) {
        spawnEnemy(region, 'hunter', spot.x, spot.y, 1);
      }
    }
  }
}

function enterRegion(game, index, fromWest) {
  game.regionIndex = index;
  const region = regionOf(game);
  const p = game.player;
  p.x = fromWest ? 2 : MAP_W - 3;
  p.y = fromWest ? region.westY : region.eastY;
  p.deepest = Math.max(p.deepest, index + 1);
  if (!region.visited) {
    region.visited = true;
    say(game, `Region ${index + 1} of 9 — ${region.def.name}. ${region.def.danger}.`, 'warn');
  } else if (region.changed) {
    say(game, `Region ${index + 1} again — ${region.def.name}, changed: ${region.weather}.`, 'warn');
  } else {
    say(game, `Back in Region ${index + 1} — ${region.def.name}.`, '');
  }
}

function attackFoe(game, foe) {
  const p = game.player;
  const weapon = GEAR[p.weapon];
  const region = regionOf(game);
  let dmg = weapon.dmg + weapon.pierce;
  const notes = [];
  if (tileAt(region, p.x, p.y) === '^') { dmg += 1; notes.push('high scree +1'); }
  if (playerHidden(game)) { dmg += 2; notes.push('ambush from cover +2'); }
  if (p.weapon === 'blade' && (foe.kind === 'thief' || foe.kind === 'wolf')) { dmg += 2; notes.push('blade is quick +2'); }
  if (p.weapon === 'spear' && dist(p.x, p.y, foe.x, foe.y) <= 1) { dmg -= 2; notes.push('spear cramped −2'); }
  if (weapon.heavy) {
    if (p.stamina < 2) { say(game, 'Too winded for the heavy axe — wait or eat first.', 'warn'); return false; }
    p.stamina -= 2;
  }
  hurtFoe(game, foe, dmg, `Your ${weapon.name} strikes${notes.length ? ' (' + notes.join(', ') + ')' : ''}`);
  return true;
}

/** Bump into a quest tile: relic, rune, cairn. Returns true if a turn passed. */
function touchQuestTile(game, x, y) {
  const region = regionOf(game);
  const t = tileAt(region, x, y);
  const p = game.player;
  if (t === 'C') {
    if (!game.quest.clueFound) {
      game.quest.clueFound = true;
      say(game, 'The cairn clue, carved deep and true:', 'warn');
      say(game, game.quest.clueText, 'warn');
    } else say(game, 'The cairn repeats its true clue.', '');
    return false; // reading is free; step on when ready
  }
  if (t === '&') {
    region.tiles[y][x] = '.';
    p.carryingRelic = true;
    completeQuest(game, 'You lift the relic. It is heavier than it looks — stamina drains faster.');
    return true;
  }
  if (t === '+') {
    const strong = p.tool === 'salt' || p.weapon === 'axe';
    if (strong || game.rng.chance(0.4)) {
      region.tiles[y][x] = '%';
      game.quest.runesLeft -= 1;
      say(game, `A curse-rune shatters${p.tool === 'salt' ? ' under grave-salt' : ''}. ${game.quest.runesLeft} remain.`, 'good');
      if (game.quest.runesLeft === 0) completeQuest(game, 'The curse breaks like ice on a lake.');
    } else {
      say(game, 'Your blade only chips the rune. Grave-salt or a climbing axe unmakes it.', 'warn');
    }
    return true;
  }
  return false;
}

function movePlayer(game, dx, dy) {
  const region = regionOf(game);
  const p = game.player;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = foeAt(region, nx, ny);
  if (foe) return attackFoe(game, foe);
  // Spear reach: stepping toward a foe two tiles off strikes it instead.
  if (p.weapon === 'spear') {
    const far = foeAt(region, p.x + dx * 2, p.y + dy * 2);
    if (far && passable(game, region, nx, ny)) return attackFoe(game, far);
  }
  const t = tileAt(region, nx, ny);
  if (t === 'C' || t === '&' || t === '+') {
    const spent = touchQuestTile(game, nx, ny);
    if (t === 'C') { p.x = nx; p.y = ny; return true; }
    return spent;
  }
  if (!passable(game, region, nx, ny)) {
    if (TERRAIN[t]?.chasm) say(game, 'A chasm. A climbing rope crosses anywhere; the bridge is guarded.', 'warn');
    else say(game, 'Rock. The mountain says no.', '');
    return false;
  }
  p.x = nx; p.y = ny;
  const ground = tileAt(region, p.x, p.y);
  if (ground === '~') { p.stamina = Math.max(0, p.stamina - 1); say(game, 'Icy water. Stamina −1.', ''); }
  if (ground === ':' ) { p.stamina = Math.max(0, p.stamina - 2); say(game, 'Hand over hand on the rope across the chasm.', ''); }
  if (ground === '=' && p.tool !== 'crampons') {
    // Ice: you slide one extra tile in the same direction, if it is open.
    const sx = p.x + dx, sy = p.y + dy;
    if (passable(game, region, sx, sy) && !foeAt(region, sx, sy)) {
      p.x = sx; p.y = sy;
      say(game, 'Ice! You slide — crampons would grip here.', 'warn');
    }
  }
  if (ground === '<') {
    if (game.regionIndex === 0) {
      if (game.quest.done) {
        game.phase = 'won';
        game.outcome = 'You came down out of the pass with the quest done and your life your own.';
        say(game, 'Home. The mountain called; you answered and returned.', 'good');
      } else {
        say(game, 'The west gate. Leave now and the quest stays undone — the pass is east (>).', 'warn');
      }
    } else enterRegion(game, game.regionIndex - 1, false);
  }
  if (ground === '>' && game.regionIndex < 8) enterRegion(game, game.regionIndex + 1, true);
  const item = regionOf(game).items.find((i) => i.x === p.x && i.y === p.y);
  if (item) say(game, `Here: ${GEAR[item.id].name} (${GEAR[item.id].note}). Press G to take it.`, 'warn');
  return true;
}

function shove(game, dx, dy) {
  const region = regionOf(game);
  const p = game.player;
  const foe = foeAt(region, p.x + dx, p.y + dy);
  if (!foe) { say(game, 'Nothing to shove there.', ''); return false; }
  if (p.stamina < 2) { say(game, 'Too winded to shove — wait or eat.', 'warn'); return false; }
  p.stamina -= 2;
  const tx = foe.x + dx, ty = foe.y + dy;
  const t = tileAt(region, tx, ty);
  if (TERRAIN[t]?.chasm || t === '~') {
    hurtFoe(game, foe, 6, `You shove the ${foe.name} into the ${TERRAIN[t].name.split(' —')[0]}`);
    if (foe.hp > 0 && foePassable(region, tx, ty)) { foe.x = tx; foe.y = ty; }
  } else if (!foePassable(region, tx, ty) || foeAt(region, tx, ty)) {
    foe.stunned = 2;
    hurtFoe(game, foe, 3, `You slam the ${foe.name} into the rock — stunned`);
  } else {
    foe.x = tx; foe.y = ty;
    say(game, `You shove the ${foe.name} back a tile. Space is a weapon too.`, 'good');
  }
  return true;
}

function throwStone(game, dx, dy) {
  const region = regionOf(game);
  const p = game.player;
  if (p.stones <= 0) { say(game, 'No stones left.', 'warn'); return false; }
  p.stones -= 1;
  let x = p.x, y = p.y;
  for (let i = 0; i < 6; i += 1) {
    x += dx; y += dy;
    const foe = foeAt(region, x, y);
    if (foe) { hurtFoe(game, foe, 2, 'A thrown stone cracks home'); return true; }
    if (TERRAIN[tileAt(region, x, y)]?.solid) break;
  }
  const ring = p.tool === 'bell' ? 7 : 4;
  let drawn = 0;
  for (const foe of region.enemies) {
    if (dist(foe.x, foe.y, x, y) <= ring && foe.brain !== 'beast') {
      foe.state = 'drawn'; foe.aimX = x; foe.aimY = y; drawn += 1;
    }
  }
  say(game, drawn ? `The stone clatters${p.tool === 'bell' ? ' and the bell rings' : ''} — ${drawn} foe(s) turn toward the noise.`
                  : 'The stone clatters away. Nothing heard it.', '');
  return true;
}

function shoot(game, dx, dy) {
  const region = regionOf(game);
  const p = game.player;
  if (p.weapon !== 'crossbow') { say(game, 'No crossbow in hand. (Find one; X shoots.)', 'warn'); return false; }
  if (p.bolts <= 0) { say(game, 'No bolts. A bundle of bolts (}) reloads you.', 'warn'); return false; }
  p.bolts -= 1;
  let x = p.x, y = p.y;
  for (let i = 0; i < 8; i += 1) {
    x += dx; y += dy;
    const foe = foeAt(region, x, y);
    if (foe) { hurtFoe(game, foe, GEAR.crossbow.dmg + GEAR.crossbow.pierce, 'A bolt flies true'); return true; }
    if (TERRAIN[tileAt(region, x, y)]?.blocksSight) break;
  }
  say(game, 'The bolt vanishes into the pines.', '');
  return true;
}

function takeItem(game) {
  const region = regionOf(game);
  const p = game.player;
  const idx = region.items.findIndex((i) => i.x === p.x && i.y === p.y);
  if (idx === -1) { say(game, 'Nothing here to take.', ''); return false; }
  const item = region.items[idx];
  const def = GEAR[item.id];
  region.items.splice(idx, 1);
  if (def.kind === 'weapon' || def.kind === 'armor' || def.kind === 'tool') {
    const slot = def.kind;
    const old = p[slot];
    p[slot] = item.id;
    say(game, `You take the ${def.name} — ${def.note}.`, 'good');
    if (old) {
      if (p.pack.length < 6) { p.pack.push(old); say(game, `The ${GEAR[old].name} goes in your pack (6 slots; swap with its number).`, ''); }
      else { region.items.push({ id: old, x: p.x, y: p.y }); say(game, `Pack full — the ${GEAR[old].name} stays here. Choices, choices.`, 'warn'); }
    }
  } else if (item.id === 'bolts') { p.bolts += 6; say(game, '+6 bolts.', 'good'); }
  else if (item.id === 'stones') { p.stones += 4; say(game, '+4 throwing stones.', 'good'); }
  else if (p.pack.length < 6) { p.pack.push(item.id); say(game, `${def.name} into the pack (${p.pack.length}/6).`, 'good'); }
  else {
    region.items.push(item);
    say(game, 'Pack full (6/6). Eat, heal or drop something first — that is the game.', 'warn');
    return false;
  }
  return true;
}

function usePack(game, index) {
  const p = game.player;
  const id = p.pack[index];
  if (!id) return false;
  const def = GEAR[id];
  if (def.kind === 'food') {
    p.pack.splice(index, 1);
    p.hunger = Math.min(100, p.hunger + 45);
    p.stamina = p.maxStamina;
    p.hp = Math.min(p.maxHp, p.hp + 2);
    say(game, 'You eat. Warmth, strength, a little courage.', 'good');
  } else if (def.kind === 'heal') {
    p.pack.splice(index, 1);
    p.hp = Math.min(p.maxHp, p.hp + 10);
    say(game, `Pine salve on the wounds. HP ${p.hp}/${p.maxHp}.`, 'good');
  } else if (def.kind === 'cure') {
    p.pack.splice(index, 1);
    p.poison = 0;
    say(game, 'The herb burns, then the poison lets go.', 'good');
  } else { // swap gear from the pack
    const slot = def.kind;
    const old = p[slot];
    p[slot] = id;
    if (old) p.pack[index] = old; else p.pack.splice(index, 1);
    say(game, `You ready the ${def.name} — ${def.note}.`, 'good');
  }
  return true;
}

/** One enemy's turn. Telegraphs first: aims and marks resolve next turn. */
function foeTurn(game, foe) {
  const region = regionOf(game);
  const p = game.player;
  if (foe.stunned > 0) { foe.stunned -= 1; return; }
  const d = dist(foe.x, foe.y, p.x, p.y);
  const sees = canSeePlayer(game, foe);

  if (foe.state === 'aiming') { // archer fires if the line is still clear
    foe.state = 'idle';
    if (sees && d <= 8 && d > 1) {
      const cover = tileAt(region, p.x, p.y) === 'T' || playerHidden(game);
      if (cover && game.rng.chance(0.6)) say(game, 'The arrow thuds into pine cover. Terrain is armour.', 'good');
      else hurtPlayer(game, foe.dmg, 'The pine archer');
    } else say(game, 'The archer looses at empty air — you broke its sight line.', 'good');
    return;
  }
  if (foe.state === 'chanting') { // acolyte blast lands on the marked tile
    foe.state = 'idle';
    if (p.x === foe.aimX && p.y === foe.aimY) hurtPlayer(game, foe.dmg, 'The curse blast');
    else say(game, 'The marked ground erupts — where you no longer stand.', 'good');
    return;
  }
  if (foe.state === 'drawn') { // following a thrown stone's noise
    const step = stepToward(region, foe.x, foe.y, foe.aimX, foe.aimY,
                            (x, y) => foePassable(region, x, y));
    if (step && !(step.x === p.x && step.y === p.y)) { foe.x = step.x; foe.y = step.y; }
    if (dist(foe.x, foe.y, foe.aimX, foe.aimY) <= 1) foe.state = 'idle';
    return;
  }
  if (!sees) { // wander the home ground
    if (game.rng.chance(0.4)) {
      const dx = game.rng.pick([-1, 0, 1]), dy = game.rng.pick([-1, 0, 1]);
      const nx = foe.x + dx, ny = foe.y + dy;
      if (foePassable(region, nx, ny) && !foeAt(region, nx, ny) && !(nx === p.x && ny === p.y)) {
        foe.x = nx; foe.y = ny;
      }
    }
    return;
  }

  const adjacent = d <= 1;
  const strike = (bonus = 0, label = `The ${foe.name}`) => {
    hurtPlayer(game, foe.dmg + bonus, label);
    if (foe.kind === 'snake' && p.poison === 0) {
      p.poison = 5;
      say(game, 'Venom! Poison ticks each turn — an antidote herb ends it.', 'bad');
    }
  };
  const chase = () => {
    const step = stepToward(region, foe.x, foe.y, p.x, p.y,
                            (x, y) => foePassable(region, x, y));
    if (step && !(step.x === p.x && step.y === p.y) && !foeAt(region, step.x, step.y)) {
      foe.x = step.x; foe.y = step.y;
    }
  };

  switch (foe.brain) {
    case 'archer':
      if (adjacent) { // weak up close: it gives ground
        const step = stepToward(region, foe.x, foe.y,
          Math.max(1, Math.min(MAP_W - 2, foe.x + Math.sign(foe.x - p.x) * 4)),
          Math.max(1, Math.min(MAP_H - 2, foe.y + Math.sign(foe.y - p.y) * 4)),
          (x, y) => foePassable(region, x, y));
        if (step && !foeAt(region, step.x, step.y)) { foe.x = step.x; foe.y = step.y; }
        say(game, 'Cornered, the archer scrambles back — it hates close work.', '');
      } else if (d <= 8) {
        foe.state = 'aiming';
        say(game, 'The archer draws a bead on you. Move behind T or into " grass!', 'warn');
      } else chase();
      break;
    case 'acolyte':
      if (d <= 6 && foe.timer <= 0) {
        foe.state = 'chanting'; foe.aimX = p.x; foe.aimY = p.y; foe.timer = 2;
        say(game, 'The acolyte marks the ground beneath you (X). Step off it!', 'warn');
      } else { foe.timer -= 1; if (adjacent) strike(); else chase(); }
      break;
    case 'thief':
      if (foe.stolen) {
        const exitX = foe.x < MAP_W / 2 ? 1 : MAP_W - 2;
        const step = stepToward(region, foe.x, foe.y, exitX, foe.y,
                                (x, y) => foePassable(region, x, y));
        if (step && !foeAt(region, step.x, step.y) && !(step.x === p.x && step.y === p.y)) {
          foe.x = step.x; foe.y = step.y;
        }
        if (foe.x <= 1 || foe.x >= MAP_W - 2) {
          region.enemies = region.enemies.filter((e) => e !== foe);
          say(game, 'The thief is gone with your ration. The pass provides — or not.', 'warn');
        }
      } else if (adjacent) {
        const foodIdx = p.pack.indexOf('ration');
        if (foodIdx !== -1) {
          p.pack.splice(foodIdx, 1);
          foe.stolen = true;
          say(game, 'The thief snatches a ration and bolts! Chase it, stone it, or let it go.', 'warn');
        } else strike();
      } else chase();
      break;
    case 'wolf':
    case 'beast': {
      const enraged = foe.kind === 'beast' && foe.hp <= foe.maxHp / 2;
      const aligned = foe.x === p.x || foe.y === p.y ||
        Math.abs(foe.x - p.x) === Math.abs(foe.y - p.y);
      if (adjacent) strike(enraged ? 2 : 0);
      else if (aligned && d <= 4 && foe.timer <= 0) {
        foe.timer = 2;
        const dx = Math.sign(p.x - foe.x), dy = Math.sign(p.y - foe.y);
        foe.x = p.x - dx; foe.y = p.y - dy;
        say(game, `The ${foe.name} lunges the whole distance!`, 'warn');
        strike(enraged ? 2 : 0);
      } else { foe.timer -= 1; chase(); if (enraged) chase(); }
      break;
    }
    case 'brute':
      foe.timer += 1;
      if (adjacent) strike();
      else if (foe.timer % 2 === 0) chase(); // slow: moves every other turn
      break;
    default: { // chaser, snake, hunter
      if (adjacent) {
        const flank = region.enemies.some((e) => e !== foe && dist(e.x, e.y, p.x, p.y) <= 1);
        strike(flank && foe.kind === 'goblin' ? 2 : 0,
               flank && foe.kind === 'goblin' ? 'The goblin (flanking!)' : `The ${foe.name}`);
      } else chase();
    }
  }
}

function endTurn(game) {
  const p = game.player;
  game.turn += 1;
  if (game.turn % 6 === 0) p.hunger = Math.max(0, p.hunger - 1);
  if (p.carryingRelic && game.turn % 4 === 0) p.stamina = Math.max(0, p.stamina - 1);
  if (p.armor === 'mail' && game.turn % 5 === 0) p.stamina = Math.max(0, p.stamina - 1);
  if (p.hunger === 0 && game.turn % 3 === 0) {
    p.hp -= 1;
    say(game, 'Starving. Eat a ration (pack number) or the mountain eats you.', 'bad');
    if (p.hp <= 0) die(game, 'hunger');
  }
  if (p.poison > 0) {
    p.poison -= 1;
    p.hp -= 1;
    say(game, `Poison ticks. HP ${Math.max(0, p.hp)}/${p.maxHp}.`, 'bad');
    if (p.hp <= 0) die(game, 'frost-snake venom');
  }
  if (game.phase !== 'play') return;
  const region = regionOf(game);
  for (const foe of [...region.enemies]) {
    if (game.phase !== 'play') break;
    if (region.enemies.includes(foe)) foeTurn(game, foe);
  }
  // Wind on the high regions pushes the light-footed; mail anchors you.
  if (game.regionIndex >= 6 && game.turn % 7 === 0 && p.armor !== 'mail' && game.phase === 'play') {
    const dx = game.rng.pick([-1, 1]);
    if (passable(game, region, p.x + dx, p.y) && !foeAt(region, p.x + dx, p.y)) {
      p.x += dx;
      say(game, 'A gust shoves you sideways. Ring mail would anchor you.', 'warn');
    }
  }
}

/**
 * One player action. Returns true when a turn passed (enemies then act).
 * action: {type:'move'|'shove'|'throw'|'shoot', dx, dy} | {type:'wait'} |
 *         {type:'take'} | {type:'use', index}
 */
export function act(game, action) {
  if (game.phase !== 'play') return false;
  let spent = false;
  if (action.type === 'move') spent = movePlayer(game, action.dx, action.dy);
  else if (action.type === 'shove') spent = shove(game, action.dx, action.dy);
  else if (action.type === 'throw') spent = throwStone(game, action.dx, action.dy);
  else if (action.type === 'shoot') spent = shoot(game, action.dx, action.dy);
  else if (action.type === 'take') spent = takeItem(game);
  else if (action.type === 'use') spent = usePack(game, action.index);
  else if (action.type === 'wait') {
    const p = game.player;
    const onFire = tileAt(regionOf(game), p.x, p.y) === '*';
    p.stamina = Math.min(p.maxStamina, p.stamina + (onFire ? 4 : 1));
    if (onFire && p.hunger > 20) p.hp = Math.min(p.maxHp, p.hp + 1);
    say(game, onFire ? 'You rest by the campfire. Breath and warmth return.'
                     : 'You wait, watching the pass breathe.', '');
    spent = true;
  }
  if (spent && game.phase === 'play') endTurn(game);
  else if (spent) game.turn += 1;
  return spent;
}

/**
 * The tactical choice right now, in plain words: read from the foes'
 * telegraphed intents and the ground under the player's boots, so an
 * ordinary encounter always names its real options — strike, shove,
 * break sight, hide, throw, eat — instead of leaving them implicit.
 */
export function choiceHints(game) {
  const region = regionOf(game);
  const p = game.player;
  const hints = [];
  const adjacent = region.enemies.filter((e) => dist(e.x, e.y, p.x, p.y) <= 1);
  const aiming = region.enemies.some((e) => e.state === 'aiming');
  const marked = region.enemies.some((e) => e.state === 'chanting' && e.aimX === p.x && e.aimY === p.y);
  const fleeing = region.enemies.some((e) => e.stolen);
  const ground = tileAt(region, p.x, p.y);
  if (marked) hints.push('STEP OFF THE X — the blast lands next turn');
  if (aiming) hints.push('break the archer’s sight: behind pine T or into grass "');
  for (const foe of adjacent) {
    if (foe.armor > 0) hints.push(`shove the ${foe.name} (F) — armour blunts blades, rock does not`);
    else if (foe.kind === 'thief') hints.push('corner the thief before it steals, or let it go');
    else hints.push(`strike the ${foe.name} by stepping into it`);
  }
  if (fleeing && p.stones > 0) hints.push('throw a stone (T) to slow the fleeing thief');
  if (ground === '^') hints.push('high scree: +1 damage while you hold it');
  if (ground === '"') hints.push('hidden in grass: ambush +2, foes lose you');
  if (p.hp <= 8 && p.pack.includes('salve')) hints.push('HP low — pine salve in the pack');
  if (p.hunger <= 20 && p.pack.includes('ration')) hints.push('hungry — eat before the next fight');
  if (hints.length === 0) hints.push('east (>) is deeper; west (<) is home. Gear gates the danger');
  return hints.slice(0, 3);
}

/** What the visible foes are about to do — the choice, in plain words. */
export function foeIntents(game) {
  const region = regionOf(game);
  const p = game.player;
  return region.enemies
    .filter((foe) => dist(foe.x, foe.y, p.x, p.y) <= 9 &&
                     lineOfSight(region, foe.x, foe.y, p.x, p.y))
    .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))
    .slice(0, 3)
    .map((foe) => {
      let intent = foe.tell;
      if (foe.state === 'aiming') intent = 'AIMING AT YOU — break sight (T / ")';
      else if (foe.state === 'chanting') intent = 'BLAST MARKED — step off the X';
      else if (foe.stolen) intent = 'fleeing with your ration';
      else if (foe.stunned > 0) intent = 'stunned — free hits';
      return { foe, intent };
    });
}
