// Updates src/data.ts and src/world.ts, and the map and the counts of the web page, from the sources that
// update/config.json names. Run it with
// `npm run update -- [report.json]`, which builds first: the current records are read from the
// built package. The report holds the summary for the pull request and whether the update may
// merge with no person reviewing it.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { RECORDS } from '../dist/records.js';
import { parseConfig } from '../update/config.mts';
import { renderAreaCodes, renderWorld } from '../update/render.mts';
import { runUpdate } from '../update/run.mts';
import { parseIsoCodes } from '../update/world-sources.mts';
import { writePage } from './page-files.mts';

const root = fileURLToPath(new URL('..', import.meta.url));
const [reportFile] = process.argv.slice(2);

const config = parseConfig(
  readFileSync(join(root, 'update', 'config.json'), 'utf8'),
);
const isoCodes = parseIsoCodes(
  readFileSync(join(root, 'update', 'iso-3166-2.json'), 'utf8'),
);
const { records, world, all, comparison } = await runUpdate(
  config,
  { records: RECORDS, isoCodes },
  fetch,
);

async function writeModule(name: string, text: string): Promise<void> {
  const file = join(root, 'src', name);
  const options = await resolveConfig(file);
  writeFileSync(file, await format(text, { ...options, filepath: file }));
}

await writeModule('data.ts', renderAreaCodes(records));
await writeModule('world.ts', renderWorld(world));
writePage(root, all);
if (reportFile !== undefined) {
  writeFileSync(
    reportFile,
    `${JSON.stringify({ safe: comparison.safe, summary: comparison.summary }, null, 2)}\n`,
  );
}
process.stdout.write(`${comparison.summary}\n`);
