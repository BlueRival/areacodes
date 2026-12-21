// Writes the map and the counts of the web page from src/data.ts. Run it with `npm run page`,
// which builds first, after a change to update/page.mts or to the text around a count.

import { fileURLToPath } from 'node:url';
import { AREA_CODES } from '../dist/records.js';
import { writePage } from './page-files.mts';

writePage(fileURLToPath(new URL('..', import.meta.url)), AREA_CODES);
