// Builds what the package holds of the world outside +1: the rows of each country and its area
// codes, the prefixes that say to which of them a number belongs, and how numbers are written.

import type { PlanRow, RouteRow } from '../src/phone.ts';
import type { Location } from '../src/types.ts';
import type {
  AreaRow,
  CountryRow,
  RegionRow,
  ServiceRow,
} from '../src/world-rows.ts';
import { type Areas, findAreas, type Route } from './areas.mts';
import { groupBy } from './group.mts';
import {
  type Admin1,
  gazetteer,
  type Located,
  type Placed,
  locate,
  type NamedPlace,
} from './locate.mts';
import type { NumberPlan } from './plans.mts';
import type { CallingCode, Range } from './ranges.mts';
import { nearestToMiddle } from './sphere.mts';

export interface WorldSources {
  readonly codes: readonly CallingCode[];
  /** The ranges of each country code but +1, which has its own sources. */
  readonly ranges: ReadonlyMap<string, readonly Range[]>;
  readonly plans: readonly NumberPlan[];
  readonly places: readonly NamedPlace[];
  readonly regions: readonly Admin1[];
}

/** The rows of the data module of the world. */
export interface World {
  readonly countries: readonly CountryRow[];
  readonly services: readonly ServiceRow[];
  readonly routes: readonly RouteRow[];
  readonly plans: readonly PlanRow[];
}

const NANP = '1';
// The one country code of no country that is free for the caller.
const TOLL_FREE = '800';
// About a meter, as fine as the locations of GeoNames.
const PRECISION = 1e5;

const round = (degrees: number): number =>
  Math.round(degrees * PRECISION) / PRECISION;

const locationRow = ({
  latitude,
  longitude,
}: Location): readonly [number, number] => [round(latitude), round(longitude)];

const byText = (left: string, right: string): number =>
  left.localeCompare(right);

function areaRow(areaCode: string, { city, location }: Located): AreaRow {
  const row = [areaCode, city ?? null] as const;
  return location === undefined ? row : [...row, ...locationRow(location)];
}

// The row of the area codes of one state.
const regionRow = (items: readonly Placed[]): readonly RegionRow[] =>
  items
    .slice(0, 1)
    .map(({ located }) => [
      located.region ?? null,
      located.regionName ?? null,
      items.map(item => areaRow(item.areaCode, item.located)),
    ]);

function regionRows(areas: readonly Placed[]): readonly RegionRow[] {
  const groups = groupBy(areas, ({ located }) =>
    JSON.stringify([located.region ?? '', located.regionName ?? '']),
  );
  return [...groups]
    .toSorted(([left], [right]) => byText(left, right))
    .flatMap(([, items]) => regionRow(items));
}

function countryLocation(
  places: readonly NamedPlace[],
): readonly [number, number] | null {
  const [first, ...others] = places.map(place => place.location);
  return first === undefined
    ? null
    : locationRow(nearestToMiddle(first, [first, ...others]));
}

// The row of the prefixes that lead to the same records.
const routeRow = (
  countryCode: string,
  routes: readonly Route[],
): readonly RouteRow[] =>
  routes
    .slice(0, 1)
    .map(({ areaCode, countries }) => [
      countryCode,
      areaCode ?? null,
      countries.join(' '),
      routes.map(route => route.prefix).join(' '),
    ]);

// The routes the library cannot see in the records: a number that starts with an area code
// belongs to every country that has the code, unless a route says otherwise.
function routeRows(
  { countryCode, countries: all }: CallingCode,
  { areas, routes }: Areas,
): readonly RouteRow[] {
  // The empty prefix is of every number: of the main country, when others share its code.
  const main: readonly Route[] =
    all.length > 1 ? [{ prefix: '', countries: all.slice(0, 1) }] : [];
  // The countries that have each area code.
  const holders = new Map(
    [...groupBy(areas, area => area.areaCode)].map(([areaCode, own]) => [
      areaCode,
      own
        .map(area => area.country)
        .toSorted(byText)
        .join(),
    ]),
  );
  const isPlain = ({ prefix, areaCode, countries }: Route): boolean =>
    prefix === areaCode &&
    holders.get(areaCode) === countries.toSorted(byText).join();
  const groups = groupBy(
    [...main, ...routes.filter(route => !isPlain(route))],
    ({ areaCode, countries }) => `${areaCode ?? ''}|${countries.join()}`,
  );
  return [...groups.values()].flatMap(items => routeRow(countryCode, items));
}

const planRow = (plan: NumberPlan): PlanRow => [
  plan.countryCode,
  plan.country ?? null,
  plan.lengths,
  plan.pattern,
  plan.internationalPrefix ?? null,
  plan.nationalPrefix ?? null,
  plan.nationalPrefixTransform ?? null,
];

interface Coded {
  readonly code: CallingCode;
  readonly areas: Areas;
}

// The area codes of each country code but +1, which has its own sources.
const codedAreas = ({
  codes,
  ranges,
}: WorldSources): ReadonlyMap<string, Coded> =>
  new Map(
    codes
      .filter(code => code.countryCode !== NANP && code.countries.length > 0)
      .map(code => [
        code.countryCode,
        { code, areas: findAreas(code, ranges.get(code.countryCode) ?? []) },
      ]),
  );

function countryRows(
  { plans, places, regions }: WorldSources,
  coded: ReadonlyMap<string, Coded>,
): readonly CountryRow[] {
  const placesOf = groupBy(places, place => place.country);
  const regionsOf = groupBy(regions, region => region.country);
  return plans.flatMap(({ countryCode, country }): readonly CountryRow[] => {
    if (country === undefined) {
      return [];
    }
    const own = placesOf.get(country) ?? [];
    const areas = (coded.get(countryCode)?.areas.areas ?? []).filter(
      area => area.country === country,
    );
    const placed = locate(areas, gazetteer(own, regionsOf.get(country) ?? []));
    return [[countryCode, country, countryLocation(own), regionRows(placed)]];
  });
}

const serviceRow = ({ countryCode, country }: NumberPlan): ServiceRow[] =>
  country === undefined
    ? [
        [
          countryCode,
          countryCode === TOLL_FREE ? 'toll-free' : 'non-geographic',
        ],
      ]
    : [];

/** The rows of the world. */
export function buildWorld(sources: WorldSources): World {
  const coded = codedAreas(sources);
  return {
    countries: countryRows(sources, coded),
    services: sources.plans.flatMap(serviceRow),
    routes: [...coded.values()].flatMap(({ code, areas }) =>
      routeRows(code, areas),
    ),
    plans: sources.plans.map(planRow),
  };
}
