// Lantern Deep hand-in program (Node 22, standard library only).
// Copies the static game and its screenshots next to the output dossier so
// the make.fun grader sees exactly what a browser would load offline.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer: only text_max_bytes shapes dossier bytes, the rest
// make this program refuse anything the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('Lantern Deep dossier written to ' + join(outputDir, 'dossier.json'));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusals(outputDir, caps, err));
  process.exitCode = 1;
}

// When buildDossier refuses, list every cap the entry breaks (not just the
// first) so a local run shows the whole repair list at once.
function describeRefusals(dir: string, limits: DossierCaps, first: DossierError): string {
  const lines: string[] = ['dossier refused: ' + first.message];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string): void => {
    for (const name of readdirSync(path)) {
      const child = join(path, name);
      const childRel = rel === '' ? name : rel + '/' + name;
      const info = lstatSync(child);
      entries++;
      if (Buffer.byteLength(childRel, 'utf8') > (limits.game_path_max_bytes ?? Infinity)) {
        lines.push('dossier cap: path over ' + limits.game_path_max_bytes + ' bytes: ' + childRel);
      }
      if (info.isDirectory()) walk(child, childRel);
      else bytes += info.size;
    }
  };
  try {
    walk(gameDir, '');
  } catch {
    lines.push('dossier: game/ could not be listed');
  }
  if (entries > (limits.game_max_files ?? Infinity)) {
    lines.push('dossier cap: game/ holds ' + entries + ' entries, over ' + limits.game_max_files);
  }
  if (bytes > (limits.game_max_bytes ?? Infinity)) {
    lines.push('dossier cap: game/ holds ' + bytes + ' bytes, over ' + limits.game_max_bytes);
  }
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    const shotLimits = limits.screenshots ?? { max: 4, max_bytes: 262144 };
    if (shots.length > shotLimits.max) {
      lines.push('dossier cap: ' + shots.length + ' screenshots, over ' + shotLimits.max);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      const info = lstatSync(path);
      if (info.size > shotLimits.max_bytes) {
        lines.push('dossier cap: screenshot ' + name + ' is ' + info.size + ' bytes, over ' + shotLimits.max_bytes);
      }
      const fd = openSync(path, 'r');
      const head = Buffer.alloc(8);
      readSync(fd, head, 0, 8, 0);
      closeSync(fd);
      const isPng = head[0] === 0x89 && head[1] === 0x50;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8;
      if (!isPng && !isJpeg) lines.push('dossier: screenshot ' + name + ' is neither PNG nor JPEG');
    }
  }
  return lines.join('\n');
}
