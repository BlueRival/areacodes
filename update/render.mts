// Writes the text of the data modules, one row per line: src/data.ts for +1 (src/rows.ts) and
// src/world.ts for the world outside it (src/world-rows.ts). The update formats the files with
// the project's formatter, which leaves the rows as they are.

import type { Row } from '../src/rows.ts';
import type { AreaCode } from '../src/types.ts';
import type { World } from './world.mts';

const HEADER = `// The area codes of the North American Numbering Plan, one row each (rows.ts). The update tool
// writes this file from public sources. Review a change to it like any other change.
//
// Sources: the NANPA NPA and rate center reports (https://www.nanpa.com), the CNAC
// central office code report (https://www.cnac.ca), and the place names and locations of
// GeoNames (https://www.geonames.org), licensed under CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/).

import type { Row } from './rows';

// One row per line keeps the package small; the formatter would spread each over ten lines.
// prettier-ignore
export const ROWS: readonly Row[] = `;

const WORLD_HEADER = `// The countries and their area codes outside +1, and how the numbers of every country are
// written and divided. The update tool writes this file from public sources. Review a change to
// it like any other change.
//
// Sources: the number ranges and number plans of libphonenumber
// (https://github.com/google/libphonenumber), Copyright The Libphonenumber Authors, licensed
// under the Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0) and changed here
// into rows; the place names and locations of GeoNames (https://www.geonames.org), licensed
// under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); and the ISO 3166-2 codes of
// Wikidata (https://www.wikidata.org), CC0.

import type { PlanRow, RouteRow } from './phone';
import type { CountryRow, ServiceRow } from './world-rows';
`;

/** The row of a record: the inverse of toAreaCode in src/rows.ts. */
export function toRow(record: AreaCode): Row {
  const { areaCode } = record;
  if (areaCode === undefined) {
    throw new Error(
      `src/data.ts holds area codes only, not +${record.countryCode}`,
    );
  }
  return [
    areaCode,
    record.type,
    record.country ?? null,
    record.region ?? null,
    record.regionName ?? null,
    record.city ?? null,
    record.location === undefined
      ? null
      : [record.location.latitude, record.location.longitude],
    record.overlays,
  ];
}

/** The text of the data module that holds the records. */
export function renderAreaCodes(records: readonly AreaCode[]): string {
  const rows = records.map(record => JSON.stringify(toRow(record)));
  return `${HEADER}[\n${rows.join(',\n')}\n];\n`;
}

function rowsOf(name: string, type: string, rows: readonly object[]): string {
  const lines = rows.map(row => JSON.stringify(row));
  return `\n// prettier-ignore\nexport const ${name}: readonly ${type}[] = [\n${lines.join(',\n')}\n];\n`;
}

/** The text of the data module that holds the world outside +1. */
export function renderWorld(world: World): string {
  return [
    WORLD_HEADER,
    rowsOf('COUNTRIES', 'CountryRow', world.countries),
    rowsOf('SERVICES', 'ServiceRow', world.services),
    rowsOf('ROUTES', 'RouteRow', world.routes),
    rowsOf('PLANS', 'PlanRow', world.plans),
  ].join('');
}
