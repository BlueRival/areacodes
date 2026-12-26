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
 * Tells you where a phone number is from: its country and, where possible, its state and city.
 *
 * A number that starts with + needs nothing else. For any other number, pass the country of the
 * person who wrote it.
 *
 * You get a list. It nearly always has one item. It has more when countries share the number, and
 * none when the area code does not exist. Many numbers, such as most mobile numbers, give only
 * the country, so check `city` before you use it.
 *
 * Throws an InvalidInputError when the text is not a phone number, or when it has no + and you
 * did not pass a country.
 * @example
 * const [place] = await lookup('+1 303 555 0100');
 * place?.city; // 'Denver'
 * await lookup('020 7946 0018', { country: 'GB' }); // London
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

/**
 * Gives you the area codes of a city, a state or a country, or the places that have an area code.
 *
 * With several fields, you get only the area codes for which all of them are true. The list is
 * empty when there are none. To read a phone number, use `lookup`.
 * @example
 * await find({ country: 'US', region: 'CO' }); // the area codes of Colorado
 * await find({ areaCode: '20', country: 'GB' }); // London
 * await find({}); // all area codes and all countries
 */
export async function find(query: Query): Promise<readonly AreaCode[]> {
  const index = await INDEX;
  return search.find(index, query);
}

/**
 * Gives you the area codes used around a point on the map, the closest first, each with its
 * distance in kilometers.
 *
 * Pass a `limit`: without one, you get every area code in the world, which is much slower.
 * 1 in 4 area codes has no known location, so it is never in the list.
 *
 * Throws an InvalidInputError when the point is not on the earth, or when the limit is less than 1
 * or not a whole number.
 * @example
 * await nearest({ latitude: 39.74, longitude: -104.99 }, { limit: 3 }); // around Denver
 */
export async function nearest(
  point: Location,
  options: NearestOptions = {},
): Promise<readonly Nearby[]> {
  const index = await INDEX;
  return search.nearest(index, point, options);
}
