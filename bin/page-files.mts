// Writes the two files of the web page that say what the data holds: the map and the counts.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AreaCode } from '../src/types.ts';
import { renderMap, renderPoints } from '../update/page.mts';

/** Writes them for the records, into the repository at `root`. */
export function writePage(root: string, records: readonly AreaCode[]): void {
  const page = join(root, 'site', 'pages', 'overview');
  const points = join(page, 'overview.md');
  writeFileSync(join(page, 'public', 'map.svg'), renderMap(records));
  writeFileSync(points, renderPoints(readFileSync(points, 'utf8'), records));
}
