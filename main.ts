// Lantern Tide — make.fun hand-in program (program/v1).
// Copies the static game and screenshots into the output directory and writes
// dossier.json describing the entry. Node stdlib only; no network.
import { cp, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const TITLE = "Lantern Tide — cast at dawn, fight the line, sell the day's catch by dusk";
const SLUG = 'best-fishing-game-20261213-1200';

const SCREENSHOTS = [
  { file: 'screenshots/1-dawn.jpg', query: '?shot=dawn&seed=20261213',
    caption: 'Dawn cast: line out to the bobber, fish shadow closing in, HUD catch count and basket value' },
  { file: 'screenshots/2-hook.jpg', query: '?shot=hook&seed=20261213',
    caption: 'Hooked: sea bass leaping on the taut line end, tension meter mid-fight' },
  { file: 'screenshots/3-log.jpg', query: '?shot=log&seed=20261213',
    caption: 'Catch logbook: species, rarity, weights, values and the day\'s catch value' },
  { file: 'screenshots/4-dusk.jpg', query: '?shot=dusk&seed=20261213',
    caption: 'Dusk settlement under the lantern: earnings, best catch, grade, fish still on the line' },
];

async function main(): Promise<void> {
  await mkdir(out, { recursive: true });
  await cp(join(here, 'game'), join(out, 'game'), { recursive: true });
  await cp(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  for (const extra of ['shots.json', 'README.md', 'LICENSE']) {
    await cp(join(here, extra), join(out, extra));
  }

  const dossier = await buildDossier({
    title: TITLE,
    slug: SLUG,
    entry: 'game/index.html',
    description:
      'One harbour day, dawn to dusk: aim and charge the cast, read the bobber, ' +
      'strike on the plunge, fight the fish on a tension meter, fill the logbook, ' +
      'sell the basket and upgrade rod, line, bait and lantern before dark. ' +
      '11 species, dawn/dusk feeding windows, dusk settlement grade. ' +
      'Static, offline, canvas-drawn, WebAudio synth, keyboard + mouse, ?seed= deterministic.',
    controls: [
      'Mouse move: aim cast',
      'Hold/release Space or mouse: charge cast, reel/ease in the fight',
      'Space/click on the plunge: hook',
      'L logbook, B shop, H help, P pause, M mute, R restart day, Esc close',
    ],
    screenshots: SCREENSHOTS,
  });

  await writeFile(join(out, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n');
  console.log(`Lantern Tide hand-in written to ${out}`);
}

await main();
