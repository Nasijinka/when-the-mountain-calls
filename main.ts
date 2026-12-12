// When the Mountain Calls — entry hand-in (Node 22, standard library only).
//
// The game itself is the static site under game/: game/index.html plus its
// ES modules, no build step, no library, no network request. This program
// copies game/ and screenshots/ to /output and writes /output/dossier.json
// with make.fun's vendored game library (vendor/makefun-game.ts, unchanged),
// exactly as the kit requires; the gate rebuilds it and compares bytes.
//
// Play locally:  node serve.ts        then open http://localhost:8080
// Hand in here:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate scorer's caps for this competition: dossier text at most 160 KiB,
// at most 4 screenshots of 256 KiB, game/ at most 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(
    `When the Mountain Calls: game/, screenshots/ and dossier.json ` +
    `(${dossier.length} bytes) written to ${out}`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Fix the named file (see RULES.txt caps) and run again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
