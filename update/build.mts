// Builds the area code records from the sources, once they are read and checked.
//
// The places of a geographic code are the GeoNames places that its exchanges (the NANPA rate
// centers in the US, the CNAC exchange areas in Canada) are named after. A code with no
// exchange of its own, such as one of a Caribbean country or a territory, has every place of
// its country or territory, and a code of an overlay with no places has those of the others.
// Its city is its most populous place, and its region the one of its city, or else the first one
// its NANPA location names. Its location is the middle of its places, or on islands the place
// nearest to that middle.

import type { AreaCode, Location } from '../src/types.ts';
import {
  AREA_NAMES,
  COUNTRIES,
  LOCATION_REGIONS,
  REGIONS,
  type Region,
} from './places.mts';

/** One area code, as the NANPA NPA report gives it. */
export interface PlanCode {
  readonly code: string;
  readonly inService: boolean;
  readonly geographic: boolean;
  readonly tollFree: boolean;
  /** As the report writes it: 'US', 'CANADA', 'ST.LUCIA', or empty. */
  readonly country: string;
  /** As the report writes it: 'CO', 'ONTARIO', 'NANP AREA', or empty. */
  readonly location: string;
  /** The codes of the overlay complex of the code, the code itself among them. */
  readonly overlayComplex: readonly string[];
}

/** A rate center or exchange area of a code, in a region of REGIONS. */
export interface Exchange {
  readonly code: string;
  readonly region: string;
  readonly name: string;
}

/** A GeoNames place. */
export interface Place {
  /** The name that is shown. */
  readonly name: string;
  /** The name in ASCII characters, which a source may use. */
  readonly asciiName: string;
  readonly geoNamesCountry: string;
  readonly admin1: string;
  readonly location: Location;
  readonly population: number;
}

export interface Sources {
  readonly codes: readonly PlanCode[];
  readonly exchanges: readonly Exchange[];
  readonly places: readonly Place[];
}

interface Found {
  readonly place: Place;
  readonly region?: Region;
}

interface Context {
  readonly byName: ReadonlyMap<string, Place>;
  readonly byCountry: ReadonlyMap<string, readonly Place[]>;
  readonly exchanges: ReadonlyMap<string, readonly Exchange[]>;
}

interface Area {
  readonly country?: string;
  readonly regions: readonly Region[];
}

interface Built {
  readonly planCode: PlanCode;
  readonly area: Area;
  readonly own: readonly Found[];
}

const NORTH_AMERICA = new Set(['US', 'CA']);
const DEGREES = 180 / Math.PI;
const PRECISION = 1e6;

/** The form of a place name in which the names of the sources and of GeoNames match. */
export function placeKey(name: string): string {
  return name
    .replace(/:.*/su, '')
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toUpperCase()
    .replaceAll(/\s+/gu, ' ')
    .replace(/ (?:ZONE|DA) \d+ ?$/u, '')
    .replaceAll(/['\u2019]/gu, '')
    .replaceAll(/[^A-Z]+/gu, ' ')
    .trim()
    .replaceAll(/\bSAINTE\b/gu, 'STE')
    .replaceAll(/\bSAINT\b/gu, 'ST');
}

const nameKey = (country: string, admin1: string, name: string): string =>
  `${country}|${admin1}|${placeKey(name)}`;

function groupBy<Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): ReadonlyMap<string, readonly Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}

// A place goes under its names in its admin1, and in its country as a whole, for a territory.
const placeKeys = (place: Place): readonly string[] =>
  [place.name, place.asciiName].flatMap(name => [
    nameKey(place.geoNamesCountry, place.admin1, name),
    nameKey(place.geoNamesCountry, '', name),
  ]);

// Where two places share a name, the more populous one.
function indexByName(places: readonly Place[]): ReadonlyMap<string, Place> {
  const byName = new Map<string, Place>();
  for (const place of places) {
    for (const key of placeKeys(place)) {
      const known = byName.get(key);
      if (known === undefined || known.population < place.population) {
        byName.set(key, place);
      }
    }
  }
  return byName;
}

function isoCountry(planCode: PlanCode): string | undefined {
  // A toll-free code serves every country of the plan, also when the report names one.
  if (planCode.country === '' || planCode.tollFree) {
    return undefined;
  }
  const iso = COUNTRIES.get(planCode.country);
  if (iso === undefined) {
    throw new Error(
      `${planCode.code}: the country ${planCode.country} is not known`,
    );
  }
  return iso;
}

function region(code: string, problem: string): Region {
  const found = REGIONS.get(code);
  if (found === undefined) {
    throw new Error(problem);
  }
  return found;
}

// The report writes this location for a code that serves the whole plan, or none at all. A
// geographic code always serves an area, so on one of those it is an error in the report.
function namesNoRegion({ geographic, location }: PlanCode): boolean {
  return location === '' || (!geographic && location === 'NANP AREA');
}

// The regions the NANPA location of a code names. Only those of the US and Canada name
// regions; elsewhere the location repeats the country.
function area(planCode: PlanCode): Area {
  const country = isoCountry(planCode);
  if (country === undefined) {
    return { regions: [] };
  }
  if (!NORTH_AMERICA.has(country) || namesNoRegion(planCode)) {
    return { country, regions: [] };
  }
  const { location } = planCode;
  const codes = REGIONS.has(location)
    ? [location]
    : LOCATION_REGIONS.get(location);
  if (codes === undefined) {
    throw new Error(`${planCode.code}: the location ${location} is not known`);
  }
  const problem = `${planCode.code}: a region of the location ${location} is not known`;
  return { country, regions: codes.map(code => region(code, problem)) };
}

// The places an exchange is named after: one place, or those of an area.
function exchangePlaces(
  exchange: Exchange,
  context: Context,
): readonly Found[] {
  const where = region(
    exchange.region,
    `${exchange.code}: the region ${exchange.region} of the exchange ${exchange.name} is not known`,
  );
  const covered = AREA_NAMES.get(`${where.code}|${placeKey(exchange.name)}`);
  return (covered ?? [exchange.name]).flatMap(name => {
    const key = nameKey(
      where.geoNamesCountry,
      where.geoNamesAdmin1 ?? '',
      name,
    );
    const place = context.byName.get(key);
    return place === undefined ? [] : [{ place, region: where }];
  });
}

const placesOf = (country: string, context: Context): readonly Place[] =>
  context.byCountry.get(country) ?? [];

// Every place of a Caribbean country, or of a territory.
function wholeArea(where: Area, context: Context): readonly Found[] {
  if (where.country !== undefined && !NORTH_AMERICA.has(where.country)) {
    return placesOf(where.country, context).map(place => ({ place }));
  }
  return where.regions
    .filter(territory => territory.geoNamesAdmin1 === undefined)
    .flatMap(territory =>
      placesOf(territory.geoNamesCountry, context).map(place => ({
        place,
        region: territory,
      })),
    );
}

function unique(found: readonly Found[]): readonly Found[] {
  return [...new Map(found.map(item => [item.place, item])).values()];
}

function ownPlaces(
  planCode: PlanCode,
  where: Area,
  context: Context,
): readonly Found[] {
  if (!planCode.geographic) {
    return [];
  }
  const exchanges = context.exchanges.get(planCode.code) ?? [];
  const found = exchanges.flatMap(exchange =>
    exchangePlaces(exchange, context),
  );
  return unique(found.length > 0 ? found : wholeArea(where, context));
}

const toDegrees = (radians: number): number =>
  Math.round(radians * DEGREES * PRECISION) / PRECISION;

type Vector = readonly [number, number, number];

// The direction from the center of the earth to a location, with length 1.
function toVector({ latitude, longitude }: Location): Vector {
  const [phi, lambda] = [latitude / DEGREES, longitude / DEGREES];
  return [
    Math.cos(phi) * Math.cos(lambda),
    Math.cos(phi) * Math.sin(lambda),
    Math.sin(phi),
  ];
}

function sum(locations: readonly Location[]): Vector {
  return locations
    .map(toVector)
    .reduce<Vector>(
      ([x, y, z], [dx, dy, dz]) => [x + dx, y + dy, z + dz],
      [0, 0, 0],
    );
}

// The location nearest to the middle of them all: the one whose direction is the closest.
function nearestToMiddle(
  first: Location,
  locations: readonly Location[],
): Location {
  const [x, y, z] = sum(locations);
  const closeness = (location: Location): number => {
    const [dx, dy, dz] = toVector(location);
    return x * dx + y * dy + z * dz;
  };
  return locations.reduce(
    (best, location) =>
      closeness(location) > closeness(best) ? location : best,
    first,
  );
}

function middle(locations: readonly Location[]): Location {
  const [x, y, z] = sum(locations);
  return {
    latitude: toDegrees(Math.atan2(z, Math.hypot(x, y))),
    longitude: toDegrees(Math.atan2(y, x)),
  };
}

function overlays(
  planCode: PlanCode,
  inService: ReadonlySet<string>,
): readonly string[] {
  if (!planCode.geographic) {
    return [];
  }
  return planCode.overlayComplex
    .filter(other => other !== planCode.code && inService.has(other))
    .toSorted((left, right) => left.localeCompare(right));
}

// The middle of islands can be in the sea. The countries of the plan outside North America have
// no region here, and its territories are no admin1 of GeoNames: all of them are islands.
const isIslands = (shown: Region | undefined): boolean =>
  shown?.geoNamesAdmin1 === undefined || shown.code === 'HI';

function placeFields(
  found: readonly Found[],
  where: Area,
): Omit<AreaCode, 'areaCode' | 'type' | 'country' | 'overlays'> {
  const main = found.reduce<Found | undefined>(
    (best, item) =>
      best === undefined || best.place.population < item.place.population
        ? item
        : best,
    undefined,
  );
  const shown = main === undefined ? where.regions[0] : main.region;
  const locations = found.map(item => item.place.location);
  return {
    ...(shown === undefined
      ? {}
      : { region: shown.code, regionName: shown.name }),
    ...(main === undefined
      ? {}
      : {
          city: main.place.name,
          location: isIslands(shown)
            ? nearestToMiddle(main.place.location, locations)
            : middle(locations),
        }),
  };
}

function typeOf(planCode: PlanCode): AreaCode['type'] {
  if (planCode.geographic) {
    return 'geographic';
  }
  return planCode.tollFree ? 'toll-free' : 'non-geographic';
}

function record(item: Built, all: readonly Built[]): AreaCode {
  const inService = new Set(all.map(other => other.planCode.code));
  const others = overlays(item.planCode, inService);
  const found =
    item.own.length > 0
      ? item.own
      : unique(
          all
            .filter(other => others.includes(other.planCode.code))
            .flatMap(other => other.own),
        );
  return {
    areaCode: item.planCode.code,
    type: typeOf(item.planCode),
    ...(item.area.country === undefined ? {} : { country: item.area.country }),
    ...placeFields(found, item.area),
    overlays: others,
  };
}

/** The records of the codes in service, in the order of their codes. */
export function buildAreaCodes(sources: Sources): readonly AreaCode[] {
  const context: Context = {
    byName: indexByName(sources.places),
    byCountry: groupBy(sources.places, place => place.geoNamesCountry),
    exchanges: groupBy(sources.exchanges, exchange => exchange.code),
  };
  const built = sources.codes
    .filter(planCode => planCode.inService)
    .toSorted((left, right) => left.code.localeCompare(right.code))
    .map((planCode): Built => {
      const where = area(planCode);
      return {
        planCode,
        area: where,
        own: ownPlaces(planCode, where, context),
      };
    });
  return built.map(item => record(item, built));
}
