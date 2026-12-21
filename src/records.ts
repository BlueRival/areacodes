// The records of every area code, built once from the rows of the data module.

import { ROWS } from './data';
import { toAreaCode } from './rows';
import type { AreaCode } from './types';

export const AREA_CODES: readonly AreaCode[] = ROWS.map(toAreaCode);
