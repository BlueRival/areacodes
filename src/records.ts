// The records of every area code and country, built once from the rows of the data modules.

import { ROWS } from './data';
import { toPlans } from './phone';
import { toAreaCode } from './rows';
import type { AreaCode } from './types';
import { COUNTRIES, PLANS, ROUTES, SERVICES } from './world';
import { countryRecords, serviceRecord } from './world-rows';

/** The area codes of +1. */
export const AREA_CODES: readonly AreaCode[] = ROWS.map(toAreaCode);

/** Every area code, every country, and every country code of no country. */
export const RECORDS: readonly AreaCode[] = [
  ...AREA_CODES,
  ...COUNTRIES.flatMap(countryRecords),
  ...SERVICES.map(serviceRecord),
];

export const NUMBER_PLANS = toPlans(PLANS);

export { ROUTES };
