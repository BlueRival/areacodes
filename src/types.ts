// The types of the records and of the questions the library answers.

/**
 * What kind of number it is, and so what you can know about it.
 * - geographic: the area code belongs to a place, so you can know its state and city.
 * - country: only the country is known, as for most mobile numbers.
 * - toll-free: the caller does not pay, as with 800 numbers. It belongs to no place.
 * - non-geographic: a special number, such as a 900 number. It belongs to no place.
 */
export type AreaCodeType =
  'geographic' | 'non-geographic' | 'toll-free' | 'country';

/** A point on the earth, in decimal degrees. */
export interface Location {
  readonly latitude: number;
  readonly longitude: number;
}

/**
 * An area code and its place, or a country as a whole. A field is undefined when we do not know
 * it, or when there is nothing to know, such as the city of a toll-free number.
 */
export interface AreaCode {
  /** The country code, without the plus sign: '1' for the United States, '44' for the United Kingdom. */
  readonly countryCode: string;
  /** The area code: '303' for Denver, '20' for London. Undefined for a country as a whole. */
  readonly areaCode?: string;
  readonly type: AreaCodeType;
  /** The country, as its two-letter ISO 3166-1 code: 'US', 'CA', 'JM'. */
  readonly country?: string;
  /** The short code of the state or province: 'CO' for Colorado, 'ON' for Ontario. */
  readonly region?: string;
  /** The name of the state or province: 'Colorado', 'Ontario'. */
  readonly regionName?: string;
  /** The largest city that uses this area code. Smaller towns around it often use the same one. */
  readonly city?: string;
  /** The middle of the area that uses this code. It is not where the phone is. */
  readonly location?: Location;
  /** Other area codes for the same place: ['720', '983'] for 303 in Denver. Known for country code 1 only. */
  readonly overlays: readonly string[];
}

/** What you are looking for. With several fields, all of them have to be true. */
export interface Query {
  /** The area code, without the 0 that people write in front of it: '20' for London. */
  readonly areaCode?: string;
  /** Only places, only toll-free numbers, and so on: 'geographic', 'toll-free'. */
  readonly type?: AreaCodeType;
  /** The country code, without the plus sign. '1' gives the United States, Canada and much of the Caribbean. */
  readonly countryCode?: string;
  /** The country, as its two-letter ISO 3166-1 code: 'US', 'GB'. */
  readonly country?: string;
  /** The short code of the state or province: 'CO'. Pass `country` too: other countries use the same codes. */
  readonly region?: string;
  /** The name of the city, in upper or lower case. Works for the largest city of an area code only. */
  readonly city?: string;
}

/** What `lookup` needs to know about a number that does not start with +. */
export interface LookupOptions {
  /** The country of the person who wrote the number, as its two-letter ISO 3166-1 code: 'US', 'GB'. */
  readonly country?: string;
}

/** How many area codes `nearest` gives you, and which ones it may choose from. */
export interface NearestOptions extends Query {
  /** How many area codes you want: 1 or more. Without it, you get all of them, which is slow. */
  readonly limit?: number;
}

/** An area code, and how far away it is. */
export interface Nearby {
  readonly areaCode: AreaCode;
  /** Kilometers from your point to the middle of the area that uses this code. */
  readonly distanceKm: number;
}
