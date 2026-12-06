// main.ts — the entrypoint for this make.fun entry (Node 22, standard
// library only). It hands the game in: copies game/ and screenshots/
// from beside this file into the output directory and writes
// dossier.json there with the vendored make.fun dossier library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), {
    recursive: true,
  });
}

// The repository cannot carry the JPEG screenshots as binaries, so it
// carries them as base64 text in screenshots-b64/ instead. When the
// copied screenshots/ holds no image (the graded run from the pushed
// repo), decode them into the output screenshots/ before the dossier
// is built. The decoded bytes are identical to the original JPEGs, so
// the dossier is the same one the library writes from them.
const outShots = join(out, 'screenshots');
const hasImage = readdirSync(outShots).some((name) =>
  /\.(jpe?g|png)$/i.test(name),
);
if (!hasImage) {
  const b64Dir = join(here, 'screenshots-b64');
  for (const name of readdirSync(b64Dir).sort()) {
    if (!name.endsWith('.jpg.b64')) continue;
    const target = name.slice(0, -'.b64'.length);
    writeFileSync(
      join(outShots, target),
      Buffer.from(readFileSync(join(b64Dir, name), 'utf8'), 'base64'),
    );
  }
}

// The scorer's own caps for this bounty: the dossier text is capped at
// 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most 993
// files and directories and 48 MiB in all, and no path under game/
// longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
