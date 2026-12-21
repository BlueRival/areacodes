// Updates src/data.ts, and the map and the counts of the web page, from the sources that
// update/config.json names. Run it with
// `npm run update -- [report.json]`, which builds first: the current records are read from the
// built package. The report holds the summary for the pull request and whether the update may
// merge with no person reviewing it.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { AREA_CODES } from '../dist/records.js';
import { parseConfig } from '../update/config.mts';
import { renderAreaCodes } from '../update/render.mts';
import { runUpdate } from '../update/run.mts';
import { writePage } from './page-files.mts';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataFile = join(root, 'src', 'data.ts');
const [reportFile] = process.argv.slice(2);

const config = parseConfig(
  readFileSync(join(root, 'update', 'config.json'), 'utf8'),
);
const { records, comparison } = await runUpdate(config, AREA_CODES, fetch);
const options = await resolveConfig(dataFile);
writeFileSync(
  dataFile,
  await format(renderAreaCodes(records), { ...options, filepath: dataFile }),
);
writePage(root, records);
if (reportFile !== undefined) {
  writeFileSync(
    reportFile,
    `${JSON.stringify({ safe: comparison.safe, summary: comparison.summary }, null, 2)}\n`,
  );
}
process.stdout.write(`${comparison.summary}\n`);
