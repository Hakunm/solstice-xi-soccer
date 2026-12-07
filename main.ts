// Solstice XI entry point for make.fun (Node 22+, zero dependencies).
// Copies static game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output)
// and emits the deterministic dossier.json verified by the sealed gate.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryAssets(repoRoot: string, outputDir: string): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  const screenshotsDest = join(outputDir, 'screenshots');
  mkdirSync(screenshotsDest, { recursive: true });
  const screenshotsSrc = join(repoRoot, 'screenshots');
  if (existsSync(screenshotsSrc)) {
    cpSync(screenshotsSrc, screenshotsDest, { recursive: true });
  }
}

function writeEntryDossier(outputDir: string, caps: DossierCaps): void {
  try {
    const dossierBytes = buildDossier(outputDir, caps);
    writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`solstice-xi main.ts refused dossier (${err.limit ?? 'rule'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

copyEntryAssets(REPO_ROOT, OUTPUT_DIR);
writeEntryDossier(OUTPUT_DIR, GATE_CAPS);
