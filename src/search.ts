// The index over the records, built once, and the searches that read it.

import { InvalidInputError } from './errors';
import { checkLocation, distanceKm } from './geo';
import type {
  AreaCode,
  Location,
  Nearby,
  NearestOptions,
  Query,
} from './types';

/** Every record, by its area code, and by each value a query can ask for. */
export interface Index {
  readonly all: readonly AreaCode[];
  readonly byCode: ReadonlyMap<string, AreaCode>;
  readonly byKey: ReadonlyMap<string, readonly AreaCode[]>;
}

// The fields a query matches exactly. The city is matched without regard to case.
const EXACT_FIELDS = ['type', 'country', 'region'] as const;

const NOTHING: readonly AreaCode[] = Object.freeze([]);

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
// 'country:US', 'city:denver'. A record has every field a query can ask for.
function keysOf(fields: Query): readonly string[] {
  const keys = EXACT_FIELDS.flatMap(field => {
    const value = fields[field];
    return value === undefined ? [] : [`${field}:${value}`];
  });
  return fields.city === undefined
    ? keys
    : [...keys, `city:${fields.city.toLowerCase()}`];
}

/** Builds the index over frozen copies of the records. The records given are not changed. */
export function buildIndex(records: readonly AreaCode[]): Index {
  const all = Object.freeze(
    records
      .map(frozen)
      .toSorted((left, right) => left.areaCode.localeCompare(right.areaCode)),
  );
  const byKey = new Map<string, AreaCode[]>();
  for (const record of all) {
    for (const key of keysOf(record)) {
      byKey.set(key, [...(byKey.get(key) ?? []), record]);
    }
  }
  return {
    all,
    byCode: new Map(all.map(record => [record.areaCode, record])),
    byKey,
  };
}

/** The records that match every field of the query, in the order of their area codes. */
export function find(index: Index, query: Query): readonly AreaCode[] {
  const keys = keysOf(query);
  const lists = keys.map(key => index.byKey.get(key) ?? NOTHING);
  const shortest = lists.reduce<readonly AreaCode[] | undefined>(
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

function checkLimit(limit: number | undefined): void {
  if (limit !== undefined && !(Number.isInteger(limit) && limit >= 1)) {
    throw new InvalidInputError(
      `limit is a whole number of 1 or more, not ${String(limit)}`,
    );
  }
}

function byDistance(left: Nearby, right: Nearby): number {
  const difference = left.distanceKm - right.distanceKm;
  return difference === 0
    ? left.areaCode.areaCode.localeCompare(right.areaCode.areaCode)
    : difference;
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
  const found = find(index, options).flatMap(record =>
    record.location === undefined
      ? []
      : [{ areaCode: record, distanceKm: distanceKm(point, record.location) }],
  );
  return found.toSorted(byDistance).slice(0, options.limit ?? found.length);
}
