// The form in which the package holds the area codes outside +1. A row for each country, state
// and area code takes far less room than a record with the name of every field. The rows become
// records once, when the package loads.

import type { AreaCode, AreaCodeType, Location } from './types';

type LocationRow = readonly [latitude: number, longitude: number];

/** One area code, the longer of the two when its location is known. */
export type AreaRow =
  | readonly [areaCode: string, city: string | null]
  | readonly [areaCode: string, city: string | null, ...location: LocationRow];

/** A state and its area codes. A part that is not known is null. */
export type RegionRow = readonly [
  region: string | null,
  regionName: string | null,
  areas: readonly AreaRow[],
];

/** A country and its area codes, by state. */
export type CountryRow = readonly [
  countryCode: string,
  country: string,
  location: LocationRow | null,
  regions: readonly RegionRow[],
];

/** A country code of no country. */
export type ServiceRow = readonly [
  countryCode: string,
  type: Extract<AreaCodeType, 'toll-free' | 'non-geographic'>,
];

const NO_OVERLAYS: readonly string[] = Object.freeze([]);

function located(
  latitude: number | undefined,
  longitude: number | undefined,
): { readonly location?: Location } {
  return latitude === undefined || longitude === undefined
    ? {}
    : { location: { latitude, longitude } };
}

function regionRecords(
  [countryCode, country]: CountryRow,
  [region, regionName, areas]: RegionRow,
): readonly AreaCode[] {
  return areas.map(([areaCode, city, latitude, longitude]) => ({
    countryCode,
    areaCode,
    type: 'geographic',
    country,
    ...(region === null ? {} : { region }),
    ...(regionName === null ? {} : { regionName }),
    ...(city === null ? {} : { city }),
    ...located(latitude, longitude),
    overlays: NO_OVERLAYS,
  }));
}

/** The record of a country, and those of its area codes. */
export function countryRecords(row: CountryRow): readonly AreaCode[] {
  const [countryCode, country, location, regions] = row;
  return [
    {
      countryCode,
      type: 'country',
      country,
      ...located(location?.[0], location?.[1]),
      overlays: NO_OVERLAYS,
    },
    ...regions.flatMap(region => regionRecords(row, region)),
  ];
}

/** The record of a country code of no country. */
export const serviceRecord = ([countryCode, type]: ServiceRow): AreaCode => ({
  countryCode,
  type,
  overlays: NO_OVERLAYS,
});
