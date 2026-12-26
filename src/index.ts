// The package: the country codes and area codes of the world, held in memory and indexed once.
// Every function returns a promise.

import { readPhoneNumber } from './phone';
import { NUMBER_PLANS, RECORDS, ROUTES } from './records';
import * as search from './search';
import type {
  AreaCode,
  Location,
  LookupOptions,
  Nearby,
  NearestOptions,
  Query,
} from './types';

export { InvalidInputError } from './errors';
export type {
  AreaCode,
  AreaCodeType,
  Location,
  LookupOptions,
  Nearby,
  NearestOptions,
  Query,
} from './types';

const INDEX = Promise.resolve(RECORDS).then(records =>
  search.buildIndex(records, ROUTES),
);

/**
 * Every area code and every country, by country code and then by area code.
 * @deprecated Use `find({})`, which gives the same list. Version 3 removes `all`.
 */
export async function all(): Promise<readonly AreaCode[]> {
  const index = await INDEX;
  return index.all;
}

/**
 * The records of an area code, such as '303', in every country that has it, or in those that
 * match the query. An empty list when there is none.
 * @deprecated Use `find({ areaCode })`, which gives the same list. Version 3 removes `get`.
 */
export async function get(
  areaCode: string,
  query: Query = {},
): Promise<readonly AreaCode[]> {
  const index = await INDEX;
  return search.findCode(index, areaCode, query);
}

/**
 * The records a phone number belongs to: the one of its area code, or of its country when it has
 * no area code or one that is not known. More than one when countries share the number's prefix.
 * Rejects with InvalidInputError when the text is not a phone number, or has no plus sign and
 * the option country is not given.
 */
export async function lookup(
  phoneNumber: string,
  options: LookupOptions = {},
): Promise<readonly AreaCode[]> {
  const index = await INDEX;
  return search.ofNumber(
    index,
    readPhoneNumber(phoneNumber, options.country, NUMBER_PLANS),
  );
}

/** The records that match every field of the query, by country code and then by area code. */
export async function find(query: Query): Promise<readonly AreaCode[]> {
  const index = await INDEX;
  return search.find(index, query);
}

/**
 * The area codes that match the options, nearest to the point first. Codes without a
 * location, such as toll-free codes, are left out, and a country is only given when none of its
 * area codes has a location. Rejects with InvalidInputError for a point that is not on the earth
 * or a limit below 1.
 */
export async function nearest(
  point: Location,
  options: NearestOptions = {},
): Promise<readonly Nearby[]> {
  const index = await INDEX;
  return search.nearest(index, point, options);
}
