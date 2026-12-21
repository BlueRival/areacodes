// Writes the records as the text of src/data.ts, one row per line (src/rows.ts). The update
// formats the file with the project's formatter, which leaves the rows as they are.

import type { Row } from '../src/rows.ts';
import type { AreaCode } from '../src/types.ts';

const HEADER = `// The area codes of the North American Numbering Plan, one row each (rows.ts). The update tool
// writes this file from public sources. Review a change to it like any other change.
//
// Sources: the NANPA NPA and rate center reports (https://www.nationalnanpa.com), the CNAC
// central office code report (https://www.cnac.ca), and the place names and locations of
// GeoNames (https://www.geonames.org), licensed under CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/).

import type { Row } from './rows';

// One row per line keeps the package small; the formatter would spread each over ten lines.
// prettier-ignore
export const ROWS: readonly Row[] = `;

/** The row of a record: the inverse of toAreaCode in src/rows.ts. */
export function toRow(record: AreaCode): Row {
  return [
    record.areaCode,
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
