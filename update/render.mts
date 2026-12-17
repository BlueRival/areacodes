// Writes the records as the text of src/data.ts. The update formats it with the project's
// formatter before it writes the file.

import type { AreaCode } from '../src/types.ts';

const HEADER = `// The area codes of the North American Numbering Plan, one record each. The update tool
// writes this file from public sources. Review a change to it like any other change.
//
// Sources: the NANPA NPA and rate center reports (https://www.nationalnanpa.com), the CNAC
// central office code report (https://www.cnac.ca), and the place names and locations of
// GeoNames (https://www.geonames.org), licensed under CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/).

import type { AreaCode } from './types';

export const AREA_CODES: readonly AreaCode[] = `;

/** The text of the data module that holds the records. */
export function renderAreaCodes(records: readonly AreaCode[]): string {
  return `${HEADER}${JSON.stringify(records, null, 2)};\n`;
}
