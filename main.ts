// Delivery entrypoint for "When the Mountain Calls".
//
// The grader runs this file with Node 22 and then reads three things out of
// the output directory: the game itself, the screenshots, and dossier.json.
// So the job here is small: mirror game/ and screenshots/ into the output
// directory, then let the official kit library build the dossier from that
// copy. The dossier bytes must match what the gate rebuilds on its side,
// which is why the caps below are the scorer's own numbers and the dossier
// itself comes from buildDossier untouched.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Scorer caps: text outline up to 160 KiB, at most 4 screenshots of 256 KiB
// each, and the game tree capped at 993 files / 48 MiB / 1000-byte paths.
// Only the text cap shapes the dossier bytes; the rest mirror refusals the
// scorer would make anyway, so an oversized entry fails here first.
const scorerCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function mirrorIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
mirrorIntoOutput('game');
mirrorIntoOutput('screenshots');

try {
  const dossier = buildDossier(outputDir, scorerCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
