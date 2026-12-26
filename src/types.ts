// The types of the records and of the questions the library answers.

/**
 * geographic: the code serves one area. toll-free: 800, 833, 844 and the others like them.
 * non-geographic: a code for a service, not for a place, such as 500 or 900.
 * country: the record of a whole country, which has no area code.
 */
export type AreaCodeType =
  'geographic' | 'non-geographic' | 'toll-free' | 'country';

/** A point on the earth, in decimal degrees. */
export interface Location {
  readonly latitude: number;
  readonly longitude: number;
}

/**
 * One area code, or a whole country. A field that a code does not have, such as the city of a
 * toll-free code, or that is not known, is left out.
 */
export interface AreaCode {
  /** The country code, as text and with no plus sign: '1', '44'. */
  readonly countryCode: string;
  /** The digits of the area code, as text and with no prefix: '303', or '20' for London. */
  readonly areaCode?: string;
  readonly type: AreaCodeType;
  /** ISO 3166-1 alpha-2 code of the country: 'US', 'CA', 'JM'. */
  readonly country?: string;
  /** The ISO 3166-2 code of the state or province, without the country: 'CO', 'ON'. */
  readonly region?: string;
  /** The name of the state or province: 'Colorado', 'Ontario'. */
  readonly regionName?: string;
  /** The main city the code serves, or the place it is named after. */
  readonly city?: string;
  /** The middle of the area the code serves, or of the country. */
  readonly location?: Location;
  /** The other codes that serve the same area. Known in +1 only. */
  readonly overlays: readonly string[];
}

/** Which area codes to return. Every field given must match; a field left out matches all. */
export interface Query {
  /** Without the 0 that people dial in front of it: '20' for London. */
  readonly areaCode?: string;
  readonly type?: AreaCodeType;
  readonly countryCode?: string;
  readonly country?: string;
  readonly region?: string;
  /** Matched without regard to upper and lower case. */
  readonly city?: string;
}

/** How lookup reads a number that does not say its country. */
export interface LookupOptions {
  /** ISO 3166-1 alpha-2 code of the country the number is dialed in: 'US', 'GB'. */
  readonly country?: string;
}

/** Which area codes nearest returns: those that match the query, at most `limit` of them. */
export interface NearestOptions extends Query {
  /** A whole number of 1 or more. Left out: every match. */
  readonly limit?: number;
}

/** An area code, and how far the middle of its area is from the point asked about. */
export interface Nearby {
  readonly areaCode: AreaCode;
  readonly distanceKm: number;
}
