// The types of the records and of the questions the library answers.

/**
 * geographic: the code serves one area. toll-free: 800, 833, 844 and the others like them.
 * non-geographic: a code for a service, not for a place, such as 500 or 900.
 */
export type AreaCodeType = 'geographic' | 'non-geographic' | 'toll-free';

/** A point on the earth, in decimal degrees. */
export interface Location {
  readonly latitude: number;
  readonly longitude: number;
}

/** One area code. A field a code does not have, such as the city of a toll-free code, is left out. */
export interface AreaCode {
  /** The three digits, as text: '303'. */
  readonly areaCode: string;
  readonly type: AreaCodeType;
  /** ISO 3166-1 alpha-2 code of the country: 'US', 'CA', 'JM'. */
  readonly country?: string;
  /** The code of the state or province: 'CO', 'ON'. */
  readonly region?: string;
  /** The name of the state or province: 'Colorado', 'Ontario'. */
  readonly regionName?: string;
  /** The main city the code serves. */
  readonly city?: string;
  /** The middle of the area the code serves. */
  readonly location?: Location;
  /** The other codes that serve the same area. */
  readonly overlays: readonly string[];
}

/** Which area codes to return. Every field given must match; a field left out matches all. */
export interface Query {
  readonly type?: AreaCodeType;
  readonly country?: string;
  readonly region?: string;
  /** Matched without regard to upper and lower case. */
  readonly city?: string;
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
