// The countries an area code belongs to.

import type { AreaCode } from './types';

// These have an ISO 3166-1 code of their own. Their area codes are in the records with the country
// 'US' and the territory as the region. The other regions of the US are no countries: 'CA' is
// California, and also Canada.
const US_TERRITORIES: ReadonlySet<string> = new Set([
  'AS',
  'GU',
  'MP',
  'PR',
  'VI',
]);

/** The countries a record belongs to: two for an area code of a territory of the United States. */
export function countriesOf({ country, region }: AreaCode): readonly string[] {
  if (country === undefined) {
    return [];
  }
  return country === 'US' && region !== undefined && US_TERRITORIES.has(region)
    ? [country, region]
    : [country];
}
