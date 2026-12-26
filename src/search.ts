// The index over the records, built once, and the searches that read it.

import { countriesOf } from './countries';
import { InvalidInputError } from './errors';
import {
  chordSquared,
  checkLocation,
  degreesOf,
  distanceKm,
  toVector,
  type Vector,
} from './geo';
import type { PhoneNumber, RouteRow } from './phone';
import type {
  AreaCode,
  Location,
  Nearby,
  NearestOptions,
  Query,
} from './types';

type Records = readonly AreaCode[];

/** A record with a location, and that location as a direction from the center of the earth. */
interface Placed {
  readonly record: AreaCode;
  readonly location: Location;
  readonly vector: Vector;
}

/** The records of the numbers of a country code, by the digits the numbers start with. */
interface Prefixes {
  readonly records: ReadonlyMap<string, Records>;
  readonly longest: number;
}

/** Every record, by each value a query can ask for, and by the prefix of its numbers. */
export interface Index {
  readonly all: Records;
  readonly byKey: ReadonlyMap<string, Records>;
  /** By country code. */
  readonly byPrefix: ReadonlyMap<string, Prefixes>;
  /** The records nearest gives, from south to north. */
  readonly byLatitude: readonly Placed[];
}

// The fields a query matches exactly. The city is matched without regard to case.
const EXACT_FIELDS = [
  'areaCode',
  'type',
  'countryCode',
  'country',
  'region',
] as const;

// The area codes of +1 are all known, so a number with another one has no record. Elsewhere it
// still has a country.
const COMPLETE = '1';

// Argentina writes a 9 in front of the area code of a mobile number.
const ARGENTINA = '54';
const ARGENTINE_MOBILE = /^9(?=\d{10}$)/u;

const NOTHING: Records = Object.freeze([]);

function frozen(record: AreaCode): AreaCode {
  const { location } = record;
  return Object.freeze({
    ...record,
    ...(location === undefined
      ? {}
      : { location: Object.freeze({ ...location }) }),
    overlays: Object.freeze([...record.overlays]),
  });
}

// The keys under which a record is found, or that a query asks for: 'type:toll-free',
// 'country:US', 'city:denver'. A query asks for fields of a record.
function keysOf(fields: Query): readonly string[] {
  const keys = EXACT_FIELDS.flatMap(field => {
    const value = fields[field];
    return value === undefined ? [] : [`${field}:${value}`];
  });
  return fields.city === undefined
    ? keys
    : [...keys, `city:${fields.city.toLowerCase()}`];
}

// A record with two countries is found under each.
const keysOfRecord = (record: AreaCode): readonly string[] => [
  ...new Set([
    ...keysOf(record),
    ...countriesOf(record).map(country => `country:${country}`),
  ]),
];

function groupBy(
  records: Records,
  keysFor: (record: AreaCode) => readonly string[],
): ReadonlyMap<string, AreaCode[]> {
  const groups = new Map<string, AreaCode[]>();
  for (const record of records) {
    for (const key of keysFor(record)) {
      const known = groups.get(key);
      if (known === undefined) {
        groups.set(key, [record]);
      } else {
        known.push(record);
      }
    }
  }
  return groups;
}

const byText = (left: string, right: string): number =>
  left < right ? -1 : Number(left > right);

function byCode(left: AreaCode, right: AreaCode): number {
  const byCountryCode = byText(left.countryCode, right.countryCode);
  if (byCountryCode !== 0) {
    return byCountryCode;
  }
  const byAreaCode = byText(left.areaCode ?? '', right.areaCode ?? '');
  return byAreaCode === 0
    ? byText(left.country ?? '', right.country ?? '')
    : byAreaCode;
}

// A prefix is an area code, or else one of a route.
function prefixesOf(own: Records, routes: readonly RouteRow[]): Prefixes {
  const codes = groupBy(own, record => [record.areaCode ?? '']);
  const routed = routes.flatMap(([, areaCode, countries, prefixes]) => {
    const names: readonly (string | undefined)[] = countries.split(' ');
    const found = Object.freeze(
      (codes.get(areaCode ?? '') ?? NOTHING).filter(record =>
        names.includes(record.country),
      ),
    );
    return prefixes.split(' ').map(prefix => [prefix, found] as const);
  });
  const records = new Map([
    ...[...codes].map(([code, list]) => [code, Object.freeze(list)] as const),
    ...routed,
  ]);
  return {
    records,
    longest: Math.max(...[...records.keys()].map(prefix => prefix.length)),
  };
}

function prefixesByCode(
  all: Records,
  routes: readonly RouteRow[],
): Index['byPrefix'] {
  return new Map(
    [...groupBy(all, record => [record.countryCode])].map(([code, own]) => [
      code,
      prefixesOf(
        own,
        routes.filter(([countryCode]) => countryCode === code),
      ),
    ]),
  );
}

// A country is a place of its own only when none of its area codes has a location.
function placed(all: Records): readonly Placed[] {
  const countries = new Set<string | undefined>(
    all.flatMap(record =>
      record.type === 'geographic' && record.location !== undefined
        ? countriesOf(record)
        : [],
    ),
  );
  return all
    .flatMap(record =>
      record.location === undefined ||
      (record.type === 'country' && countries.has(record.country))
        ? []
        : [
            {
              record,
              location: record.location,
              vector: toVector(record.location),
            },
          ],
    )
    .toSorted(
      (left, right) => left.location.latitude - right.location.latitude,
    );
}

/** Builds the index over frozen copies of the records. The records given are not changed. */
export function buildIndex(
  records: Records,
  routes: readonly RouteRow[],
): Index {
  const all = Object.freeze(records.map(frozen).toSorted(byCode));
  return {
    all,
    byKey: groupBy(all, keysOfRecord),
    byPrefix: prefixesByCode(all, routes),
    byLatitude: placed(all),
  };
}

function withKeys(index: Index, keys: readonly string[]): Records {
  const lists = keys.map(key => index.byKey.get(key) ?? NOTHING);
  const shortest = lists.reduce<Records | undefined>(
    (best, list) =>
      best === undefined || list.length < best.length ? list : best,
    undefined,
  );
  if (shortest === undefined) {
    return index.all;
  }
  const rest = lists
    .filter(list => list !== shortest)
    .map(list => new Set(list));
  return shortest.filter(record => rest.every(set => set.has(record)));
}

/** The records that match every field of the query, by country code and area code. */
export const find = (index: Index, query: Query): Records =>
  withKeys(index, keysOf(query));

/** The records of the area code that match every field of the query. */
export const findCode = (
  index: Index,
  areaCode: string,
  query: Query,
): Records => withKeys(index, [`areaCode:${areaCode}`, ...keysOf(query)]);

/** The records a phone number belongs to: of its area code, or else of its country. */
export function ofNumber(index: Index, number: PhoneNumber): Records {
  const { countryCode } = number;
  const digits =
    countryCode === ARGENTINA
      ? number.digits.replace(ARGENTINE_MOBILE, '')
      : number.digits;
  const prefixes = index.byPrefix.get(countryCode);
  const shortest = countryCode === COMPLETE ? 1 : 0;
  for (let size = prefixes?.longest ?? -1; size >= shortest; size -= 1) {
    const found = prefixes?.records.get(digits.slice(0, size));
    if (found !== undefined) {
      return found;
    }
  }
  return NOTHING;
}

function checkLimit(limit: number | undefined): void {
  if (limit !== undefined && !(Number.isInteger(limit) && limit >= 1)) {
    throw new InvalidInputError(
      `limit is a whole number of 1 or more, not ${String(limit)}`,
    );
  }
}

function byDistance(left: Nearby, right: Nearby): number {
  const order = left.distanceKm - right.distanceKm;
  return order === 0 ? byCode(left.areaCode, right.areaCode) : order;
}

function matcher(query: Query): (record: AreaCode) => boolean {
  const city = query.city?.toLowerCase();
  const fields = EXACT_FIELDS.filter(field => query[field] !== undefined);
  return record =>
    fields.every(field => record[field] === query[field]) &&
    (city === undefined || record.city?.toLowerCase() === city);
}

// Where a place on the latitude belongs among the places, which go from south to north.
function positionOf(places: readonly Placed[], latitude: number): number {
  let low = 0;
  let high = places.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const place = places[middle];
    if (place !== undefined && place.location.latitude < latitude) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

// The places from the latitude outward, the one with the nearest latitude first.
function* outward(
  places: readonly Placed[],
  latitude: number,
): Generator<Placed, void> {
  const gap = (place: Placed | undefined): number =>
    place === undefined
      ? Infinity
      : Math.abs(place.location.latitude - latitude);
  let north = positionOf(places, latitude);
  let south = north - 1;
  let next = places[north] ?? places[south];
  while (next !== undefined) {
    const [above, below] = [places[north], places[south]];
    if (gap(above) <= gap(below)) {
      next = above;
      north += 1;
    } else {
      next = below;
      south -= 1;
    }
    if (next !== undefined) {
      yield next;
    }
  }
}

interface Candidate {
  readonly place: Placed;
  /** Grows with the distance from the point, and is much faster to compute. */
  readonly chord: number;
}

function byChord(left: Candidate, right: Candidate): number {
  const order = left.chord - right.chord;
  return order === 0 ? byCode(left.place.record, right.place.record) : order;
}

// The nearest places found so far, at most `limit` of them, the nearest first.
function withPlace(
  found: readonly Candidate[],
  next: Candidate,
  limit: number,
): readonly Candidate[] {
  const at = found.findIndex(item => byChord(next, item) < 0);
  return at === -1
    ? [...found, next].slice(0, limit)
    : [...found.slice(0, at), next, ...found.slice(at, limit - 1)];
}

interface Few {
  readonly point: Location;
  readonly limit: number;
  readonly isMatch: (record: AreaCode) => boolean;
}

// Goes north and south from the point, and stops where the latitude alone is farther away than
// the places found.
function nearestFew(
  places: readonly Placed[],
  { point, limit, isMatch }: Few,
): readonly Candidate[] {
  const from = toVector(point);
  let found: readonly Candidate[] = [];
  let farthest = Infinity;
  let reach = Infinity;
  for (const place of outward(places, point.latitude)) {
    if (Math.abs(place.location.latitude - point.latitude) > reach) {
      return found;
    }
    const chord = chordSquared(from, place.vector);
    if (chord <= farthest && isMatch(place.record)) {
      found = withPlace(found, { place, chord }, limit);
      farthest = found[limit - 1]?.chord ?? Infinity;
      reach = degreesOf(farthest);
    }
  }
  return found;
}

/**
 * The records that match the options and have a location, nearest to the point first.
 * Throws InvalidInputError for a point that is not on the earth or a limit below 1.
 */
export function nearest(
  index: Index,
  point: Location,
  options: NearestOptions,
): readonly Nearby[] {
  checkLocation(point);
  checkLimit(options.limit);
  const { limit } = options;
  const isMatch = matcher(options);
  const places =
    limit === undefined
      ? index.byLatitude.filter(({ record }) => isMatch(record))
      : nearestFew(index.byLatitude, { point, limit, isMatch }).map(
          ({ place }) => place,
        );
  return places
    .map(({ record, location }) => ({
      areaCode: record,
      distanceKm: distanceKm(point, location),
    }))
    .toSorted(byDistance);
}
