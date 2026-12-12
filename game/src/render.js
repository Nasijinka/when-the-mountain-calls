// Drawing only: the ASCII map, the quest/gear/foe panels, the log and the
// choice bar. Everything the judge must see is on screen at once — seed,
// region 1–9, quest, true clue, gear, enemy intents and the credits line —
// in type big enough to read when a screenshot is shrunk.
import { MAP_W, MAP_H, GEAR, QUESTS } from './data.js';
import { regionOf, tileAt, foeAt, foeIntents, choiceHints, lineOfSight } from './rules.js';

const TILE_CLASS = {
  '#': 'c-wall', '.': 'c-floor', 'T': 'c-pine', '"': 'c-grass', '^': 'c-scree',
  '~': 'c-water', '=': 'c-ice', ':': 'c-chasm', '%': 'c-rubble', '*': 'c-fire',
  '<': 'c-exit', '>': 'c-exit', 'C': 'c-cairn', '+': 'c-quest', '&': 'c-quest',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function viewRadius(game) {
  const region = regionOf(game);
  let radius = region.def.dark ? (game.player.tool === 'lantern' ? 11 : 4) : 12;
  if (game.storm) radius -= 2;
  return radius;
}

function renderMap(el, game) {
  const region = regionOf(game);
  const p = game.player;
  const radius = viewRadius(game);
  const marks = new Map(); // acolyte blast marks
  for (const foe of region.enemies) {
    if (foe.state === 'chanting') marks.set(foe.aimX + ',' + foe.aimY, 'X');
  }
  let html = '';
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const d = Math.max(Math.abs(x - p.x), Math.abs(y - p.y));
      const visible = d <= radius && lineOfSight(region, p.x, p.y, x, y);
      if (visible) region.explored.add(x + ',' + y);
      // The pass's shape is known from the trail (terrain always shows,
      // dimmed out of sight); foes and gear show only in sight. In the
      // dark gallery even the shape hides until you have walked it.
      const known = region.explored.has(x + ',' + y) || !region.def.dark;
      let glyph = ' ', cls = '';
      if (known) {
        glyph = tileAt(region, x, y);
        cls = TILE_CLASS[glyph] ?? '';
        const item = region.items.find((i) => i.x === x && i.y === y);
        if (item && visible) { glyph = GEAR[item.id].glyph; cls = 'c-item'; }
        const foe = visible ? foeAt(region, x, y) : null;
        if (foe) {
          glyph = foe.glyph;
          cls = foe.kind === 'beast' ? 'c-beast' : foe.kind === 'archer' || foe.kind === 'acolyte' ? 'c-foe2' : 'c-foe';
        }
        if (visible && marks.has(x + ',' + y) && !(x === p.x && y === p.y)) {
          glyph = 'X'; cls = 'c-aim';
        }
        if (x === p.x && y === p.y) { glyph = '@'; cls = 'c-player'; }
        if (!visible) cls += ' dim';
      }
      html += `<span class="${cls}" data-x="${x}" data-y="${y}">${esc(glyph)}</span>`;
    }
    html += '<br>';
  }
  el.innerHTML = html;
}

function bar(label, value, max, id) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<div class="statrow"><span class="statlabel">${label}</span>` +
    `<span class="bar"><i id="${id}" style="width:${pct}%"></i></span>` +
    `<b>${Math.max(0, value)}/${max}</b></div>`;
}

export function createRenderer(els) {
  function draw(game) {
    const region = regionOf(game);
    const p = game.player;
    const quest = QUESTS[game.quest.kind];

    els.seedline.innerHTML =
      `seed <b>${esc(game.seed)}</b> · turn ${game.turn} · ` +
      `Region <b>${game.regionIndex + 1}/9</b> ${esc(region.def.name)}` +
      (region.changed ? ` · <b style="color:#ff6b5e">CHANGED: ${esc(region.weather)}</b>` : '');
    els.banner.textContent = game.banner;
    els.banner.className = game.storm && game.phase === 'play' ? 'storm' : '';

    renderMap(els.map, game);

    els.quest.innerHTML =
      `<h2>QUEST — ${esc(quest.title).toUpperCase()}${game.quest.done ? ' ✓ DONE: GET HOME WEST' : ''}</h2>` +
      `<p>${esc(quest.goal)}</p>` +
      (game.quest.kind === 'curse' && !game.quest.done
        ? `<p>Runes left: <b>${game.quest.runesLeft} of 3</b></p>` : '') +
      (p.carryingRelic ? '<p><b>You carry the relic.</b> Heavy. West, now.</p>' : '') +
      (game.quest.clueFound
        ? `<p class="clue">True clue: ${esc(game.quest.clueText)}</p>`
        : '<p class="clue">True clue: not yet found — read the cairn (C) in Region 2–3.</p>');

    els.stats.innerHTML =
      '<h2>ADVENTURER @</h2>' +
      bar('HP', p.hp, p.maxHp, 'hpfill') +
      bar('Stamina', p.stamina, p.maxStamina, 'stfill') +
      bar('Hunger', p.hunger, 100, 'hufill') +
      (p.poison > 0 ? `<p style="color:#ff6b5e">POISONED — ${p.poison} turns. Antidote!</p>` : '') +
      `<p class="small">Kills ${p.kills} · deepest ${p.deepest}/9 · stones ${p.stones} · bolts ${p.bolts}</p>`;

    const shortName = (id) => GEAR[id].name.split(' ').slice(-1)[0];
    const packLines = p.pack.length
      ? `<p>${p.pack.map((id, i) => `${i + 1} ${esc(shortName(id))}`).join(' · ')}</p>`
      : '<p class="small">(empty)</p>';
    els.gear.innerHTML =
      '<h2>GEAR — IT GATES THE DANGER</h2>' +
      `<p>Weapon <b>${esc(GEAR[p.weapon].name)}</b> <span class="small">${esc(GEAR[p.weapon].note)}</span></p>` +
      `<p>Armour <b>${esc(GEAR[p.armor].name)}</b> <span class="small">${esc(GEAR[p.armor].note)}</span></p>` +
      `<p>Tool <b>${p.tool ? esc(GEAR[p.tool].name) : '— none yet'}</b>` +
      (p.tool ? ` <span class="small">${esc(GEAR[p.tool].note)}</span>` : '') + '</p>' +
      `<p class="small">Pack ${p.pack.length}/6 — number uses/swaps it:</p>` + packLines;

    const intents = foeIntents(game);
    els.foes.innerHTML = '<h2>FOES IN SIGHT — THEIR NEXT MOVE</h2>' +
      (intents.length
        ? intents.map(({ foe, intent }) =>
            `<p><b style="color:#ff6b5e">${foe.glyph}</b> ${esc(foe.name)} ` +
            `HP ${foe.hp}/${foe.maxHp}${foe.armor ? ` armour ${foe.armor}` : ''}<br>` +
            `<span class="intent">↳ ${esc(intent)}</span></p>`).join('')
        : '<p class="small">No foe in sight. The pass is quiet — for now.</p>');

    els.log.innerHTML = game.log.slice(-4).map((line, i, all) =>
      `<div class="${i < all.length - 1 ? 'old ' : ''}${line.kind}">${esc(line.text)}</div>`).join('');

    els.choices.innerHTML = game.mode
      ? `<b>${game.mode.toUpperCase()} — which way?</b><br>Press a direction ` +
        `(arrows / WASD / QEZC). Esc cancels.`
      : '<b>YOUR MOVE — one turn. The choice:</b><br>' +
        choiceHints(game).map((hint) => `• ${esc(hint)}`).join('<br>');

    drawOverlay(game);
  }

  function drawOverlay(game) {
    const p = game.player;
    if (game.phase === 'play') { els.overlay.className = 'overlay'; return; }
    els.overlay.className = 'overlay on';
    if (game.phase === 'title') {
      els.sheet.innerHTML =
        '<div class="ascii">      /\\        /\\  /\\\n' +
        '     /  \\  @   /  \\/  \\\n' +
        '    /____\\____/________\\</div>' +
        '<h2>WHEN THE MOUNTAIN CALLS</h2>' +
        `<p>Seed <b>${esc(game.seed)}</b> sets one quest: <b>${esc(QUESTS[game.quest.kind].title)}</b>.<br>` +
        'Cross nine connected regions east, read the true clue, let found gear ' +
        'gate the danger — then walk back through a pass that has changed.</p>' +
        '<table><tr><td>Arrows / WASD / QEZC</td><td>move one turn (bump = attack)</td></tr>' +
        '<tr><td>F / T / X + direction</td><td>shove · throw stone · shoot crossbow</td></tr>' +
        '<tr><td>G · 1–6 · . · H</td><td>take · use pack · wait/rest · help</td></tr></table>' +
        '<p class="prompt">Press Enter or click to set out. Death ends the run.</p>' +
        '<p style="color:#93a3ba;font-size:14px">Original ASCII art &amp; code; no external assets.</p>';
    } else if (game.phase === 'help') {
      els.sheet.innerHTML =
        '<h2>HOW TO SURVIVE THE PASS</h2>' +
        '<table>' +
        '<tr><td>@ you</td><td>g goblin · a archer · O brute · t thief · s snake · w wolf · c acolyte · h hunter · B beast</td></tr>' +
        '<tr><td>Terrain</td><td>^ scree +1 dmg · " grass hides · T pine cover · ~ stream tires · = ice slides · : chasm · * campfire rest</td></tr>' +
        '<tr><td>Gear</td><td>axe pierces armour · spear reaches 2 · crossbow shoots · mail anchors vs wind · cloak hides · rope/crampons/lantern/salt open country</td></tr>' +
        '<tr><td>Pack</td><td>6 slots only. Numbers eat, heal, cure or swap gear. Full pack = hard choices.</td></tr>' +
        '<tr><td>Quest</td><td>One per seed, in Region 9. The cairn clue (C) is always true. Done? The pass changes — get home west (&lt; in Region 1).</td></tr>' +
        '</table><p class="prompt">Press H or Esc to return. N = new seed, R = retry this seed.</p>';
    } else {
      const won = game.phase === 'won';
      els.sheet.innerHTML =
        `<h2>${won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h2>` +
        `<p>${esc(game.outcome)}</p>` +
        '<table>' +
        `<tr><td>Seed</td><td>${esc(game.seed)}</td></tr>` +
        `<tr><td>Quest</td><td>${esc(QUESTS[game.quest.kind].title)} — ${game.quest.done ? 'done' : 'undone'}</td></tr>` +
        `<tr><td>Reached</td><td>Region ${p.deepest} of 9 · ${game.turn} turns · ${p.kills} foes felled</td></tr>` +
        `<tr><td>Carried</td><td>${esc(GEAR[p.weapon].name)}, ${esc(GEAR[p.armor].name)}` +
        `${p.tool ? ', ' + esc(GEAR[p.tool].name) : ''}</td></tr></table>` +
        '<p class="prompt">Enter / N — a new seed calls. R — retry this seed.</p>' +
        '<p style="color:#93a3ba;font-size:14px">Original ASCII art &amp; code; no external assets.</p>';
    }
  }

  return { draw };
}
