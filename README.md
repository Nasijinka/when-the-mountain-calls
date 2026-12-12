# When the Mountain Calls — The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Nasijinka/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Nasijinka/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser roguelike drawn in ASCII. One seed deals a
mountain pass of **nine connected regions** and sets exactly **one quest**:
recover a relic, break a curse, or drive out a beast. A carved cairn early
on gives a **true clue**. The gear you find gates the danger — and when the
quest is done, the pass **changes** (storm, flood, rockfall, hunters) for
the walk home. Death ends the run, and the run reports its outcome.

Entry for the make.fun competition
[When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

## How to play

```sh
node serve.ts        # then open http://localhost:8080
```

Add `?seed=N` for a fixed mountain — the same seed always deals the same
pass, quest, clue, gear and enemies. The seed is shown on screen.

Cross the nine regions east (`>`), read the cairn clue (`C`) in Region 2–3,
finish the quest in Region 9, then return west and leave by the gate (`<`
in Region 1). Hunger, stamina and poison tick every turn; campfires (`*`)
are where you rest.

## Controls

| Keys | Action |
| --- | --- |
| Arrows / WASD / QEZC | Move one turn; stepping into a foe strikes it |
| F + direction | Shove — into rock (stun), a stream or a chasm |
| T + direction | Throw a stone — damage, or noise that draws foes away |
| X + direction | Shoot the hand crossbow (needs bolts and clear sight) |
| G | Take what you stand on |
| 1–6 | Use / eat / swap a pack item (the pack holds only six) |
| . or Space | Wait; rest faster at a campfire |
| H | Help overlay |
| N / R | New seed / retry this seed |
| Mouse | Click a tile to step toward it |

## Design notes

- **Every ordinary encounter is a choice.** Enemies telegraph: the archer
  aims one turn and fires the next (break its sight line behind pine `T` or
  grass `"`), the acolyte marks the ground under you (`X`), the wolf and
  the Beast lunge in a straight line, the thief steals a ration and runs
  (chase it, stone it, or let it go), the armoured brute is slow but blunts
  blades (shove it, hold high scree `^`, or bring a climbing axe). The panel
  names each visible foe's next move, and the choice bar names your options.
- **Gear shapes decisions.** Weapons trade off (quick blade, armour-piercing
  axe that costs stamina, reach-2 spear that is weak up close, crossbow with
  limited bolts); armour trades off (padded, ring mail that anchors you
  against wind but drains stamina, shadow cloak that hides you in cover);
  one tool at a time opens country — rope crosses chasms anywhere,
  crampons grip ice, a lantern sees in the dark gallery, grave-salt unmakes
  curse-runes, a bell makes thrown stones ring farther. A six-slot pack
  forces you to leave good things behind.
- **Terrain is tactics.** Scree is high ground (+1 damage), grass hides and
  ambushes, pines block arrows and sight, streams tire you, ice slides you,
  chasms need rope or the guarded bridge.
- **The return is a different pass.** Completing the quest raises the storm:
  regions change weather, rockfall and flood reshape paths, surviving foes
  harden, and storm hunters wait on the road home.
- **Legible at a glance.** Seed, region 1–9, quest, true clue, gear, pack,
  enemy intents, log and choices are always on screen in large ASCII type.

## Structure

- `game/index.html` — page, layout and styles
- `game/src/data.js` — the nine regions, enemies, gear, quests (pure data)
- `game/src/world.js` — seeded generation of the pass
- `game/src/rules.js` — turns, combat, enemy brains, quest, the changed pass
- `game/src/render.js` — ASCII map and panels
- `game/src/input.js` — keyboard and mouse, one turn per press
- `game/src/shots.js` — the four screenshot scenes (`?shot=…`)
- `game/src/random.js` — seeded RNG
- `game/src/main.js` — boot
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the vendored make.fun library
- `serve.ts` — local static server for `game/`
- `screenshots/` — four real renders of the game (quest, encounter, return, end)

Zero dependencies, no build step, no network requests. All ASCII art and
code are original; no external assets or libraries are used (credited
in-game as well).

## License

MIT — see [LICENSE](LICENSE).
