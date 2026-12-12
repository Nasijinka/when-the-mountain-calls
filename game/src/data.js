// The mountain's cast and catalogue: nine regions, the enemies that haunt
// them, the gear that gates their dangers, and the three quests a seed can
// set. Pure data — world.js deals it out, rules.js makes it act.

export const MAP_W = 46;
export const MAP_H = 21;

/** Terrain glyphs. Every one is a tactical fact, not decoration. */
export const TERRAIN = {
  '#': { name: 'rock wall', solid: true, blocksSight: true },
  '.': { name: 'stony path' },
  'T': { name: 'pine — cover, blocks arrows & sight', cover: true, blocksSight: true },
  '"': { name: 'tall grass — hide here', hide: true },
  '^': { name: 'scree — high ground, +1 damage', high: true },
  '~': { name: 'cold stream — costs stamina', wet: true },
  '=': { name: 'ice — you slide without crampons', ice: true },
  ':': { name: 'chasm — rope crosses it, boots do not', chasm: true },
  '%': { name: 'fresh rockfall', solid: true },
  '*': { name: 'campfire — wait here to rest', rest: true },
  '<': { name: 'westward trail' },
  '>': { name: 'eastward trail' },
  'C': { name: 'cairn — a true clue is carved here' },
  '+': { name: 'curse-rune stone' },
  '&': { name: 'the relic' },
};

/**
 * The nine connected regions of the pass, west gate to far shrine. Each has
 * its own terrain mix, its own danger, and the gear that answers it.
 */
export const REGIONS = [
  { name: 'Gate of First Snow', biome: 'pines', danger: 'goblins test the trail',
    scatter: { T: 26, '"': 10, '^': 4 }, foes: ['goblin', 'goblin'] },
  { name: 'Whispering Pines', biome: 'pines', danger: 'archers shoot from the trees',
    scatter: { T: 44, '"': 16, '^': 4 }, foes: ['archer', 'goblin', 'goblin'] },
  { name: 'The Ford of Bells', biome: 'stream', danger: 'a thief works the crossing',
    scatter: { T: 14, '"': 12, '^': 8 }, stream: true, foes: ['thief', 'goblin', 'snake'] },
  { name: 'Scree Stair', biome: 'scree', danger: 'an armoured brute holds the stair',
    scatter: { '^': 60, T: 8, '"': 6 }, foes: ['brute', 'archer', 'goblin'] },
  { name: 'The Howling Cut', biome: 'chasm', danger: 'a chasm, one guarded bridge',
    scatter: { '^': 26, T: 10, '"': 8 }, chasm: true, foes: ['archer', 'wolf', 'goblin'] },
  { name: 'Wolfwood Hollow', biome: 'pines', danger: 'wolves hunt in pairs',
    scatter: { T: 38, '"': 22, '^': 6 }, foes: ['wolf', 'wolf', 'thief'] },
  { name: 'The Lightless Gallery', biome: 'dark', danger: 'dark — a lantern sees far',
    scatter: { '^': 20, '"': 4 }, dark: true, foes: ['acolyte', 'snake', 'goblin'] },
  { name: 'Glacier Teeth', biome: 'ice', danger: 'ice slides the careless',
    scatter: { '=': 90, '^': 18, T: 6 }, foes: ['brute', 'archer', 'wolf'] },
  { name: 'Shrine of the Ninth Wind', biome: 'shrine', danger: 'the quest ends here',
    scatter: { '^': 30, T: 12, '"': 8, '=': 20 }, foes: ['acolyte', 'brute', 'archer'] },
];

/** Enemy kinds. `brain` is the behaviour rules.js runs; `tell` is its hint. */
export const ENEMIES = {
  goblin:  { glyph: 'g', name: 'goblin', hp: 6, dmg: 2, armor: 0, brain: 'chaser',
             tell: 'chases; flanks for +2 dmg' },
  archer:  { glyph: 'a', name: 'pine archer', hp: 5, dmg: 3, armor: 0, brain: 'archer',
             tell: 'aims, then fires — break sight' },
  brute:   { glyph: 'O', name: 'armoured brute', hp: 16, dmg: 5, armor: 2, brain: 'brute',
             tell: 'slow, armour 2 — shove / axe / scree' },
  thief:   { glyph: 't', name: 'trail thief', hp: 5, dmg: 1, armor: 0, brain: 'thief',
             tell: 'steals food, then flees' },
  snake:   { glyph: 's', name: 'frost snake', hp: 4, dmg: 1, armor: 0, brain: 'snake',
             tell: 'bite poisons — antidote!' },
  wolf:    { glyph: 'w', name: 'pass wolf', hp: 7, dmg: 3, armor: 0, brain: 'wolf',
             tell: 'lunges straight — sidestep' },
  acolyte: { glyph: 'c', name: 'curse acolyte', hp: 7, dmg: 4, armor: 0, brain: 'acolyte',
             tell: 'marks ground, then blasts' },
  hunter:  { glyph: 'h', name: 'storm hunter', hp: 10, dmg: 4, armor: 1, brain: 'chaser',
             tell: 'storm hunter: stops your return' },
  beast:   { glyph: 'B', name: 'the Ninth-Wind Beast', hp: 30, dmg: 6, armor: 1, brain: 'beast',
             tell: 'armour 1, lunges, enrages when bleeding' },
};

/**
 * Gear. Weapons and armour trade against each other; tools open country
 * that is otherwise a wall, a slide or a dark room. The pack holds six.
 */
export const GEAR = {
  blade:    { glyph: '/', name: 'short blade', kind: 'weapon', dmg: 3, pierce: 0,
              note: 'quick: +2 vs thief/wolf' },
  axe:      { glyph: '/', name: 'climbing axe', kind: 'weapon', dmg: 5, pierce: 2, heavy: true,
              note: 'pierces armour; tiring' },
  spear:    { glyph: '/', name: 'ash spear', kind: 'weapon', dmg: 4, pierce: 1, reach: true,
              note: 'reach 2; weak up close' },
  crossbow: { glyph: '}', name: 'hand crossbow', kind: 'weapon', dmg: 4, pierce: 1, ranged: true,
              note: 'X shoots; needs bolts' },
  padded:   { glyph: '[', name: 'padded coat', kind: 'armor', armor: 1,
              note: 'armour 1, light' },
  mail:     { glyph: '[', name: 'ring mail', kind: 'armor', armor: 3, heavy: true,
              note: 'armour 3; wind-proof, tiring' },
  cloak:    { glyph: '[', name: 'shadow cloak', kind: 'armor', armor: 0, stealth: true,
              note: 'no armour; cover hides you' },
  rope:     { glyph: '(', name: 'climbing rope', kind: 'tool', note: 'cross chasms anywhere' },
  crampons: { glyph: '(', name: 'crampons', kind: 'tool', note: 'ice grips instead of sliding' },
  lantern:  { glyph: '(', name: 'storm lantern', kind: 'tool', note: 'see far in the dark gallery' },
  salt:     { glyph: '(', name: 'pouch of grave-salt', kind: 'tool', note: 'curse-runes crumble at a touch' },
  bell:     { glyph: '(', name: 'brass bell', kind: 'tool', note: 'thrown stones ring twice as far' },
  ration:   { glyph: '%', name: 'trail ration', kind: 'food', note: 'eat: hunger & stamina back' },
  salve:    { glyph: '!', name: 'pine salve', kind: 'heal', note: 'heals 10 HP' },
  antidote: { glyph: '!', name: 'antidote herb', kind: 'cure', note: 'ends poison' },
  bolts:    { glyph: '}', name: 'bundle of bolts', kind: 'ammo', note: '+6 crossbow bolts' },
  stones:   { glyph: '*', name: 'pouch of stones', kind: 'ammo', note: '+4 throwing stones' },
};

/** The gear dealt into regions 1–7, shuffled by the seed. */
export const GEAR_POOL = ['axe', 'spear', 'crossbow', 'mail', 'cloak',
  'rope', 'crampons', 'lantern', 'salt', 'bell'];

/** The three quests. A seed sets exactly one. */
export const QUESTS = {
  relic: {
    title: 'Recover the Relic',
    goal: 'Take the relic (&) from the far shrine and carry it home west.',
    clue: (region) => `“The relic sleeps in Region ${region}, under guard. ` +
      'It is heavy: eat before the walk home, and fear the storm that follows.”',
  },
  curse: {
    title: 'Break the Curse',
    goal: 'Shatter the three curse-runes (+) in the far shrine, then return west.',
    clue: (region) => `“Three runes bind the curse in Region ${region}. ` +
      'Grave-salt or a climbing axe unmakes them; a blade only chips.”',
  },
  beast: {
    title: 'Drive Out the Beast',
    goal: 'Slay the Ninth-Wind Beast (B) in the far shrine, then return west.',
    clue: (region) => `“The Beast dens in Region ${region}. It lunges straight ` +
      'and hates high scree. Sidestep, then strike its flank.”',
  },
};
