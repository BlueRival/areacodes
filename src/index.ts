// The package: the area codes of the North American Numbering Plan, held in memory and
// indexed once. Every function returns a promise.

import { AREA_CODES } from './records';
import { areaCodeOf } from './phone';
import * as search from './search';
import type {
  AreaCode,
  Location,
  Nearby,
  NearestOptions,
  Query,
} from './types';

export { InvalidInputError } from './errors';
export type {
  AreaCode,
  AreaCodeType,
  Location,
  Nearby,
  NearestOptions,
  Query,
} from './types';

const INDEX = Promise.resolve(AREA_CODES).then(search.buildIndex);

/** Every area code, in the order of the codes. */
export async function all(): Promise<readonly AreaCode[]> {
  const index = await INDEX;
  return index.all;
}

/** The record of an area code, such as '303', or undefined when the code is not in service. */
export async function get(areaCode: string): Promise<AreaCode | undefined> {
  const index = await INDEX;
  return index.byCode.get(areaCode);
}

/**
 * The record of the area code of a phone number, or undefined when the code is not in service.
 * Rejects with InvalidInputError when the text is not a phone number of the plan.
 */
export async function lookup(
  phoneNumber: string,
): Promise<AreaCode | undefined> {
  const index = await INDEX;
  return index.byCode.get(areaCodeOf(phoneNumber));
}

/** The area codes that match every field of the query, in the order of the codes. */
export async function find(query: Query): Promise<readonly AreaCode[]> {
  const index = await INDEX;
  return search.find(index, query);
}

/**
 * The area codes that match the options, nearest to the point first. Codes without a
 * location, such as toll-free codes, are left out. Rejects with InvalidInputError for a point
 * that is not on the earth or a limit below 1.
 */
export async function nearest(
  point: Location,
  options: NearestOptions = {},
): Promise<readonly Nearby[]> {
  const index = await INDEX;
  return search.nearest(index, point, options);
}
