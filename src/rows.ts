// The data module of +1 holds each area code as one row, a list of its fields, which takes far less
// room in the package than a record with the name of every field. The rows become records
// once, when the package loads.

import type { AreaCode, AreaCodeType } from './types';

/**
 * One area code: [areaCode, type, country, region, regionName, city, [latitude, longitude],
 * overlays]. A field the code does not have is null.
 */
export type Row = readonly [
  areaCode: string,
  type: AreaCodeType,
  country: string | null,
  region: string | null,
  regionName: string | null,
  city: string | null,
  location: readonly [latitude: number, longitude: number] | null,
  overlays: readonly string[],
];

/** The record of a row, without the fields the row holds as null. */
export function toAreaCode([
  areaCode,
  type,
  country,
  region,
  regionName,
  city,
  location,
  overlays,
]: Row): AreaCode {
  return {
    countryCode: '1',
    areaCode,
    type,
    ...(country === null ? {} : { country }),
    ...(region === null ? {} : { region }),
    ...(regionName === null ? {} : { regionName }),
    ...(city === null ? {} : { city }),
    ...(location === null
      ? {}
      : { location: { latitude: location[0], longitude: location[1] } }),
    overlays,
  };
}
