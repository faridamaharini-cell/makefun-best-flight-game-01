// main.ts — the hand-in program for Meridian Sky Courier (Node 22, stdlib only).
// The game itself is plain static files under game/ (game/index.html plus its
// ES modules and the vendored three.js build); this program just gathers the
// entry: it copies game/ and screenshots/ next to this file into the output
// directory and writes the dossier.json the judge reads, using the vendored
// make.fun library. Nothing here is time- or random-dependent, so running it
// twice produces identical bytes.
//
// Local check:  MAKEFUN_OUTPUT_DIR=/tmp/flight-out node main.ts
// In the grader: /output is used when MAKEFUN_OUTPUT_DIR is unset.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Every path is resolved from this file's own location, never from the
// process working directory, so the program works from any cwd.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });

mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
const shotDir = join(repoRoot, 'screenshots');
if (existsSync(shotDir)) {
  cpSync(shotDir, join(outputDir, 'screenshots'), { recursive: true });
}

// The caps are the scorer's own gates: a dossier holds at most 4
// screenshots of 256 KiB each, a game of at most 993 files / 48 MiB with
// no path over 1000 bytes, and 160 KiB of dossier text.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
