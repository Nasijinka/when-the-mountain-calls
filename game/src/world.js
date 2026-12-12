// World-building: one seed deals a nine-region mountain pass. Regions are
// chained west to east by trails (< >); each is a small ASCII map with its
// own terrain, enemies and gear. The quest object waits in region 9, the
// true clue on a cairn early on, and the tools that gate the dangers are
// dealt into the regions before the danger they answer.
import { MAP_W, MAP_H, REGIONS, ENEMIES, GEAR, GEAR_POOL, QUESTS } from './data.js';
import { createRandom } from './random.js';

export const key = (x, y) => x + ',' + y;

function blankRegion(def, index) {
  const tiles = [];
  for (let y = 0; y < MAP_H; y += 1) {
    const row = [];
    for (let x = 0; x < MAP_W; x += 1) {
      row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? '#' : '.');
    }
    tiles.push(row);
  }
  return {
    index, def, tiles, enemies: [], items: [], explored: new Set(),
    changed: false, weather: 'clear cold', visited: false,
  };
}

/** Carve a winding west–east path so every region can always be crossed. */
function carvePath(region, rng) {
  let y = Math.floor(MAP_H / 2);
  const path = [];
  for (let x = 1; x < MAP_W - 1; x += 1) {
    region.tiles[y][x] = '.';
    path.push([x, y]);
    if (rng.chance(0.35)) y = Math.max(2, Math.min(MAP_H - 3, y + rng.pick([-1, 1])));
    region.tiles[y][x] = '.';
  }
  region.westY = path[0][1];
  region.eastY = y;
  return path;
}

function scatter(region, rng) {
  for (const [glyph, count] of Object.entries(region.def.scatter)) {
    for (let n = 0; n < count; n += 1) {
      const x = rng.int(1, MAP_W - 2);
      const y = rng.int(1, MAP_H - 2);
      if (region.tiles[y][x] === '.') region.tiles[y][x] = glyph;
    }
  }
  // Rock outcrops break sight lines and make corners worth fighting from.
  for (let n = 0; n < 7; n += 1) {
    let x = rng.int(3, MAP_W - 4);
    let y = rng.int(2, MAP_H - 3);
    const len = rng.int(2, 5);
    for (let i = 0; i < len; i += 1) {
      if (region.tiles[y][x] === '.') region.tiles[y][x] = '#';
      x += rng.pick([-1, 0, 1]);
      y += rng.pick([-1, 0, 1]);
      x = Math.max(1, Math.min(MAP_W - 2, x));
      y = Math.max(1, Math.min(MAP_H - 2, y));
    }
  }
}

function addStream(region, rng) {
  const x0 = rng.int(18, 26);
  const bridgeY = rng.int(4, MAP_H - 5);
  for (let y = 1; y < MAP_H - 1; y += 1) {
    const x = x0 + Math.round(Math.sin(y / 3) * 2);
    region.tiles[y][x] = y === bridgeY ? '.' : '~';
    region.tiles[y][x + 1] = y === bridgeY ? '.' : '~';
  }
  region.bridge = { x: x0, y: bridgeY };
}

function addChasm(region, rng) {
  const x0 = rng.int(19, 25);
  const bridgeY = rng.int(4, MAP_H - 5);
  for (let y = 1; y < MAP_H - 1; y += 1) {
    for (let dx = 0; dx < 3; dx += 1) {
      region.tiles[y][x0 + dx] = y === bridgeY ? '.' : ':';
    }
  }
  region.bridge = { x: x0 + 1, y: bridgeY };
}

/** A free floor tile, preferring one far from the west trail. */
function freeTile(region, rng, minX = 3) {
  for (let tries = 0; tries < 300; tries += 1) {
    const x = rng.int(minX, MAP_W - 3);
    const y = rng.int(2, MAP_H - 3);
    const t = region.tiles[y][x];
    if ((t === '.' || t === '^' || t === '"') &&
        !region.enemies.some((e) => e.x === x && e.y === y) &&
        !region.items.some((i) => i.x === x && i.y === y)) return { x, y };
  }
  return { x: MAP_W - 4, y: Math.floor(MAP_H / 2) };
}

export function spawnEnemy(region, kind, x, y, scale = 0) {
  const base = ENEMIES[kind];
  const foe = {
    kind, glyph: base.glyph, name: base.name, x, y,
    hp: base.hp + scale, maxHp: base.hp + scale,
    dmg: base.dmg + (scale > 0 ? 1 : 0), armor: base.armor,
    brain: base.brain, tell: base.tell,
    state: 'idle', timer: 0, aimX: -1, aimY: -1, stolen: false, stunned: 0,
  };
  region.enemies.push(foe);
  return foe;
}

/** Build the whole run from a seed. Returns the game state rules.js drives. */
export function buildWorld(seed) {
  const rng = createRandom(seed);
  const questKind = rng.pick(Object.keys(QUESTS));
  const regions = REGIONS.map((def, i) => blankRegion(def, i));

  for (const region of regions) {
    carvePath(region, rng);
    scatter(region, rng);
    if (region.def.stream) addStream(region, rng);
    if (region.def.chasm) addChasm(region, rng);
    // Trails: west back the way you came, east deeper into the pass.
    region.tiles[region.westY][1] = '<';
    region.tiles[region.eastY][MAP_W - 2] = '>';
    if (region.index === 8) region.tiles[region.eastY][MAP_W - 2] = '#';
    if (region.index % 3 === 0) { // a campfire to rest at, off the path
      const spot = freeTile(region, rng, 6);
      region.tiles[spot.y][spot.x] = '*';
    }
  }

  // The true clue: a cairn in region 2 or 3, always before the hard country.
  const clueRegion = regions[rng.int(1, 2)];
  const cairn = freeTile(clueRegion, rng, 8);
  clueRegion.tiles[cairn.y][cairn.x] = 'C';

  // Gear dealt into regions 1–7, so the answer to a danger is found first.
  const pool = rng.shuffle(GEAR_POOL);
  pool.forEach((gearId, i) => {
    const region = regions[i % 7];
    const spot = freeTile(region, rng, 5);
    region.items.push({ id: gearId, x: spot.x, y: spot.y });
  });
  // Consumables sprinkled along the way.
  for (const region of regions) {
    for (const id of ['ration', rng.pick(['salve', 'antidote', 'bolts', 'stones'])]) {
      const spot = freeTile(region, rng, 4);
      region.items.push({ id, x: spot.x, y: spot.y });
    }
  }

  // Enemies per region, tougher the deeper you go.
  for (const region of regions) {
    for (const kind of region.def.foes) {
      const spot = freeTile(region, rng, region.index === 0 ? 16 : 8);
      spawnEnemy(region, kind, spot.x, spot.y, Math.floor(region.index / 3));
    }
  }

  // The quest itself, in region 9 (index 8).
  const shrine = regions[8];
  const quest = { kind: questKind, done: false, runesLeft: 0, clueFound: false,
                  clueText: QUESTS[questKind].clue(9) };
  if (questKind === 'relic') {
    const spot = freeTile(shrine, rng, MAP_W - 12);
    shrine.tiles[spot.y][spot.x] = '&';
    quest.x = spot.x; quest.y = spot.y;
  } else if (questKind === 'curse') {
    quest.runesLeft = 3;
    for (let n = 0; n < 3; n += 1) {
      const spot = freeTile(shrine, rng, 10 + n * 10);
      shrine.tiles[spot.y][spot.x] = '+';
    }
  } else {
    const spot = freeTile(shrine, rng, MAP_W - 14);
    spawnEnemy(shrine, 'beast', spot.x, spot.y);
  }

  const start = regions[0];
  return {
    seed: String(seed), rng, regions, quest,
    regionIndex: 0, turn: 0, phase: 'title', // title | play | dead | won
    mode: null, // null | 'shove' | 'throw' | 'shoot'
    player: {
      x: 3, y: start.westY, hp: 30, maxHp: 30, stamina: 10, maxStamina: 10,
      hunger: 100, poison: 0, kills: 0, deepest: 1, carryingRelic: false,
      weapon: 'blade', armor: 'padded', tool: null,
      pack: ['ration', 'ration', 'salve'], stones: 3, bolts: 0,
    },
    log: [], banner: '', storm: false, outcome: '',
  };
}

export { GEAR };
