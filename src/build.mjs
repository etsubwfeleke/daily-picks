// Runs every section that is due and records what the site should show in
// docs/data/manifest.json. A section that fails leaves yesterday's content in
// place and is reported, but never stops the others.
//
//   node src/build.mjs                 normal run (needs GROQ_API_KEY)
//   node src/build.mjs --mock          dry run with stand-in model replies, writes preview/
//   REDO=daily node src/build.mjs      redo sections even if already done (see sectionsToRedo)

import { cp, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { daysBetween, siteToday } from './lib/dates.mjs';
import { createModel } from './lib/model.mjs';
import { createStore } from './lib/store.mjs';
import { updateBooks } from './sections/books.mjs';
import { updateCrafts } from './sections/crafts.mjs';
import { updateHistory } from './sections/history.mjs';
import { updateNews } from './sections/news.mjs';
import { updateTrivia } from './sections/trivia.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mock = process.argv.includes('--mock');

// Trivia is last: it is written from whatever the others produced.
const SECTIONS = [
  ['books', updateBooks],
  ['crafts', updateCrafts],
  ['news', updateNews],
  ['history', updateHistory],
  ['trivia', updateTrivia],
];

function sectionsToRedo() {
  const words = (process.env.REDO ?? '').split(',').map((word) => word.trim()).filter(Boolean);
  const redo = new Set();
  for (const word of words) {
    if (word === 'all') SECTIONS.forEach(([name]) => redo.add(name));
    else if (word === 'daily') ['news', 'history', 'trivia'].forEach((name) => redo.add(name));
    else if (word !== 'none') redo.add(word);
  }
  return redo;
}

// Daily files older than keepDays are dropped so the repository stays small.
async function prune(store, keepDays, today) {
  for (const dir of ['news', 'history', 'games/trivia']) {
    for (const file of await store.list(dir)) {
      const date = file.replace('.json', '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && daysBetween(date, today) > keepDays) await store.remove(`${dir}/${file}`);
    }
  }
}

async function main() {
  const config = JSON.parse(await readFile(join(root, 'config.json'), 'utf8'));
  const out = join(root, mock ? 'preview' : 'docs');

  if (mock) {
    // A dry run gets its own copy of the site so docs/ is never touched.
    await rm(out, { recursive: true, force: true });
    await cp(join(root, 'docs'), out, { recursive: true, filter: (src) => !src.includes(join('docs', 'data')) });
  }

  const store = createStore(join(out, 'data'));
  const day = siteToday(config.timezone);
  const ask = createModel({ apiKey: process.env.GROQ_API_KEY, models: config.models, mock });
  const manifest = await store.read('manifest.json', { errors: {} });
  manifest.errors ??= {};
  const before = JSON.stringify(manifest);
  const redo = sectionsToRedo();
  const failed = [];

  for (const [name, update] of SECTIONS) {
    try {
      const changed = await update({ day, config, store, ask, manifest, force: redo.has(name) });
      delete manifest.errors[name];
      console.log(`${name}: ${changed ? 'updated' : 'already current'}`);
    } catch (error) {
      failed.push(name);
      manifest.errors[name] = { message: error.message, at: day.generatedAt };
      console.error(`${name}: FAILED - ${error.message}`);
    }
  }

  await prune(store, config.keepDays, day.date);

  // Only touch the manifest when something changed, so idle runs commit nothing.
  if (JSON.stringify(manifest) !== before) {
    manifest.timezone = config.timezone;
    manifest.generatedAt = day.generatedAt;
    await store.write('manifest.json', manifest);
  }

  if (mock) console.log(`Dry run written to ${out}`);
  if (failed.length > 0) {
    console.error(`Failed: ${failed.join(', ')}`);
    process.exitCode = 1;
  }
}

await main();
