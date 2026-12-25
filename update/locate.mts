// Finds the city, the state or province and the location of an area code outside +1 from the names
// libphonenumber has for its places, in the places of GeoNames. The city is the most populous of
// those with many of its numbers, and the location is the middle of them all.
//
// Many places share a name. In most countries the area codes that start with the same digits are
// near each other, so of the places with a name the one nearest to those neighbors is the right
// one, and a place far away from all of them is not. Where the codes of a country do not follow
// its map, as in the United Kingdom, it is the one with far more people than the others. When no
// place is clearly the right one, the city keeps the name of the source and has no location.

import type { Location } from '../src/types.ts';
import type { Area } from './areas.mts';
import { placeKey } from './build.mts';
import { kilometers, middle } from './sphere.mts';

/** A GeoNames place, with every name it goes by. */
export interface NamedPlace {
  readonly name: string;
  readonly asciiName: string;
  readonly alternateNames: readonly string[];
  readonly country: string;
  readonly admin1: string;
  readonly location: Location;
  readonly population: number;
}

/** A state, province or the like. */
export interface Admin1 {
  readonly country: string;
  /** The code of GeoNames. */
  readonly admin1: string;
  readonly name: string;
  /** The code of ISO 3166-2 without the country: 'BE' for Berlin. */
  readonly isoCode?: string;
}

/** What is known of the place of an area code. A field that is not known is left out. */
export interface Located {
  readonly region?: string;
  readonly regionName?: string;
  readonly city?: string;
  readonly location?: Location;
}

/** An area code and what is known of its place. */
export interface Placed {
  readonly areaCode: string;
  readonly located: Located;
}

/** The places and states of one country. */
export interface Gazetteer {
  readonly places: ReadonlyMap<string, readonly NamedPlace[]>;
  readonly regions: ReadonlyMap<string, Admin1>;
  readonly byAdmin1: ReadonlyMap<string, Admin1>;
  /** The states that are a city, by their GeoNames codes. */
  readonly cityStates: ReadonlySet<string>;
  readonly all: readonly NamedPlace[];
}

/** A town a name stands for, and the places it can be. */
interface Town {
  readonly areaCode: string;
  /** How many numbers of the area code are there. */
  readonly numbers: number;
  readonly candidates: readonly NamedPlace[];
  /** True when only a part of the name is known, so its neighbors have to confirm it. */
  readonly partly: boolean;
}

interface Named {
  readonly area: Area;
  readonly towns: readonly Town[];
  readonly region?: Admin1;
}

const MIN_NEIGHBORS = 3;
// How far a place may be from its neighbors: some of their usual distance, or this at least.
const MIN_REACH_KM = 40;
const REACH = 3;
// More neighbors than this say nothing new.
const MAX_NEIGHBORS = 25;
// How many times the people of the second place with its name the right place has.
const CLEARLY_LARGER = 4;
// A state with this share of its people in one city is that city, such as Moscow.
const CITY_STATE = 0.8;
// A place with a smaller share than this of the numbers of the first place is not the main city.
const MANY = 0.1;
// The codes of a country follow its map when neighbors are nearer than this share of the distance
// between any two of its places.
const NEAR = 0.5;
// A name of a state that this many area codes have stands for the state, not for a city in it.
const MIN_CODES_OF_REGION = 3;
const REGION_WORDS =
  /\b(?:PROVINCE|REGION|STATE|OBLAST|PREFECTURE|DISTRICT|COUNTY|DEPARTMENT|TERRITORY|GOVERNORATE|REPUBLIC OF|REPUBLIC|KRAI)\b/gu;

const AREA_WORDS =
  /\b(?:PROVINCE|REGION|STATE|OBLAST|PREFECTURE|DISTRICT|COUNTY|DEPARTMENT|TERRITORY|GOVERNORATE|REPUBLIC|KRAI|CANTON|ZONE|AREA|NORTH|SOUTH|EAST|WEST|NORTHERN|SOUTHERN|EASTERN|WESTERN|CENTRAL|MIDDLE)\b/u;

const regionKey = (name: string): string =>
  placeKey(name).replaceAll(REGION_WORDS, '').replaceAll(/\s+/gu, ' ').trim();

function add<Value>(
  map: Map<string, Value[]>,
  key: string,
  value: Value,
): void {
  const known = map.get(key);
  if (known === undefined) {
    map.set(key, [value]);
  } else if (!known.includes(value)) {
    known.push(value);
  }
}

function cityStatesOf(places: readonly NamedPlace[]): ReadonlySet<string> {
  const people = new Map<string, readonly [largest: number, all: number]>();
  for (const { admin1, population } of places) {
    const [largest, sum] = people.get(admin1) ?? [0, 0];
    people.set(admin1, [Math.max(largest, population), sum + population]);
  }
  return new Set(
    [...people]
      .filter(([, [largest, sum]]) => largest > CITY_STATE * sum)
      .map(([admin1]) => admin1),
  );
}

/** The gazetteer of one country. */
export function gazetteer(
  places: readonly NamedPlace[],
  regions: readonly Admin1[],
): Gazetteer {
  const byName = new Map<string, NamedPlace[]>();
  for (const place of places) {
    for (const name of [place.name, place.asciiName, ...place.alternateNames]) {
      add(byName, placeKey(name), place);
    }
  }
  return {
    places: byName,
    // Moscow Oblast is Moscow too, unless there is a state with that very name.
    regions: new Map(
      [
        (region: Admin1) => regionKey(region.name),
        (region: Admin1) => placeKey(region.name),
        (region: Admin1) => placeKey(region.isoCode ?? region.name),
      ].flatMap(keyOf =>
        regions.map(region => [keyOf(region), region] as const),
      ),
    ),
    byAdmin1: new Map(regions.map(region => [region.admin1, region])),
    cityStates: cityStatesOf(places),
    all: places,
  };
}

interface Reading {
  readonly names: string;
  readonly region?: Admin1;
}

// 'Campinas - SP' is a town and its state. 'Shenyang/Tieling, Liaoning' is two towns and theirs.
function readName(name: string, regions: Gazetteer['regions']): Reading {
  const text = name.replaceAll(/\([^)]*\)+/gu, '');
  const at = Math.max(text.lastIndexOf(','), text.lastIndexOf(' - '));
  const last = text.slice(at).replace(/^(?:,| - )/u, '');
  const region = at === -1 ? undefined : regions.get(regionKey(last));
  return region === undefined
    ? { names: text }
    : { names: text.slice(0, at), region };
}

// The places with the name, in the region when there is one with the name there.
function candidates(
  name: string,
  region: Admin1 | undefined,
  places: Gazetteer['places'],
): readonly NamedPlace[] {
  const all = places.get(placeKey(name)) ?? [];
  const inside = all.filter(place => place.admin1 === region?.admin1);
  return inside.length > 0 ? inside : all;
}

// The towns of a name: the whole of it, or else each of its parts, or else the name without its
// last word: 'Duisburg-Rheinhausen' is a part of Duisburg, and 'Elze Leine' is Elze on the Leine.
function townsOf(
  { names, region }: Reading,
  places: Gazetteer['places'],
): readonly Omit<Town, 'areaCode' | 'numbers'>[] {
  const readings = [
    { list: [names], partly: false },
    { list: names.split(/[/,&]| - | and /u), partly: false },
    { list: [names.replace(/[- ][^- ]*$/u, '')], partly: true },
  ];
  return (
    readings
      .map(({ list, partly }) =>
        list
          .map(name => ({
            candidates: candidates(name, region, places),
            partly,
          }))
          .filter(town => town.candidates.length > 0),
      )
      .find(towns => towns.length > 0) ?? []
  );
}

function read(
  area: Area,
  { places, regions }: Gazetteer,
  regionNames: ReadonlySet<string>,
): Named {
  // Next to the names of towns, the name of a state is the state: 'Pernambuco' is not Recife in
  // an area code that has 'Petrolina - PE' too.
  const isState = (name: string): boolean =>
    regionNames.has(name) ||
    (regions.has(regionKey(name)) &&
      area.places.some(
        other => readName(other.name, regions).region !== undefined,
      ));
  const towns = area.places.filter(({ name }) => !isState(name));
  const region = area.places
    .map(
      ({ name }) =>
        readName(name, regions).region ?? regions.get(regionKey(name)),
    )
    .find(found => found !== undefined);
  return {
    area,
    towns: towns.flatMap(({ name, numbers }) =>
      townsOf(readName(name, regions), places).map(town => ({
        areaCode: area.areaCode,
        numbers,
        ...town,
      })),
    ),
    ...(region === undefined ? {} : { region }),
  };
}

// The names of states that several area codes have.
function namesOfRegions(
  areas: readonly Area[],
  { regions, cityStates }: Gazetteer,
): ReadonlySet<string> {
  const counts = new Map<string, number>();
  for (const { name } of areas.flatMap(area => area.places)) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const isState = (name: string): boolean => {
    const region = regions.get(regionKey(name));
    return region !== undefined && !cityStates.has(region.admin1);
  };
  return new Set(
    [...counts]
      .filter(([name, count]) => count >= MIN_CODES_OF_REGION && isState(name))
      .map(([name]) => name),
  );
}

function median(values: readonly number[]): number {
  const half = Math.floor(values.length / 2);
  const sorted = values.toSorted((left, right) => left - right);
  return Math.max(...sorted.slice(half, half + 1));
}

/** The places that are the only one with their name, by each prefix of their area codes. */
type Neighbors = ReadonlyMap<string, readonly NamedPlace[]>;

function neighborsByPrefix(towns: readonly Town[]): Neighbors {
  const map = new Map<string, NamedPlace[]>();
  for (const { areaCode, candidates: places, partly } of towns) {
    const [place, ...others] = places;
    if (place !== undefined && others.length === 0 && !partly) {
      for (let size = 0; size <= areaCode.length; size += 1) {
        add(map, areaCode.slice(0, size), place);
      }
    }
  }
  return map;
}

// The places whose area codes share the most digits with the one of the town.
function neighborsOf(
  { areaCode, candidates: places }: Town,
  neighbors: Neighbors,
): readonly Location[] {
  for (let size = areaCode.length; size > 0; size -= 1) {
    const near = (neighbors.get(areaCode.slice(0, size)) ?? []).filter(
      place => !places.includes(place),
    );
    if (near.length >= MIN_NEIGHBORS) {
      const step = Math.ceil(near.length / MAX_NEIGHBORS);
      return near
        .filter((_, index) => index % step === 0)
        .map(place => place.location);
    }
  }
  return [];
}

const distanceTo = (locations: readonly Location[], from: Location): number =>
  median(locations.map(location => kilometers(from, location)));

// Whether the area codes of the country that share digits are near each other.
function followsMap(towns: readonly Town[], neighbors: Neighbors): boolean {
  const places = neighbors.get('') ?? [];
  const step = Math.ceil(places.length / MAX_NEIGHBORS);
  const all = places
    .filter((_, index) => index % step === 0)
    .map(place => place.location);
  const shares = towns.flatMap(town => {
    const [place, ...others] = town.candidates;
    const near = neighborsOf(town, neighbors);
    return place === undefined || others.length > 0 || near.length === 0
      ? []
      : [distanceTo(near, place.location) / distanceTo(all, place.location)];
  });
  return shares.length > 0 && median(shares) < NEAR;
}

// The place with far more people than any other of its name.
function clearlyLargest({ candidates: places }: Town): NamedPlace | undefined {
  const [first, second] = places.toSorted(
    (left, right) => right.population - left.population,
  );
  return first === undefined ||
    first.population < CLEARLY_LARGER * (second?.population ?? 0)
    ? undefined
    : first;
}

// The place nearest to the neighbors, when it is not too far from them.
function nearNeighbors(
  { candidates: places }: Town,
  neighbors: readonly Location[],
): NamedPlace | undefined {
  const [best] = places
    .map(place => ({ place, away: distanceTo(neighbors, place.location) }))
    .toSorted((left, right) => left.away - right.away);
  const usual = median(neighbors.map(from => distanceTo(neighbors, from)));
  const reach = Math.max(MIN_REACH_KM, REACH * usual);
  return best !== undefined && best.away <= reach ? best.place : undefined;
}

const regionFields = (region: Admin1 | undefined): Located =>
  region === undefined
    ? {}
    : {
        ...(region.isoCode === undefined ? {} : { region: region.isoCode }),
        regionName: region.name,
      };

// The name of the source, when it is the name of a town: not of a state or a part of a country.
function townName(name: string, { regions }: Gazetteer): string | undefined {
  const { names } = readName(name, regions);
  const isTown =
    !regions.has(regionKey(names)) &&
    !/[/,]/u.test(names) &&
    placeKey(names).search(AREA_WORDS) === -1;
  return isTown ? names.trim() : undefined;
}

interface Found {
  readonly place: NamedPlace;
  readonly numbers: number;
}

// The most populous of the places that have many of the numbers.
function mainOf(found: readonly Found[]): NamedPlace | undefined {
  const most = Math.max(...found.map(({ numbers }) => numbers));
  return found
    .filter(({ numbers }) => numbers >= MANY * most)
    .map(({ place }) => place)
    .toSorted((left, right) => right.population - left.population)[0];
}

function located(
  { area, region }: Named,
  found: readonly Found[],
  names: Gazetteer,
): Located {
  const main = mainOf(found);
  if (main === undefined) {
    const city = area.places
      .slice(0, 1)
      .map(({ name }) => townName(name, names))[0];
    return {
      ...regionFields(region),
      ...(city === undefined ? {} : { city }),
    };
  }
  return {
    ...regionFields(names.byAdmin1.get(main.admin1)),
    city: main.name,
    location: middle(
      [...new Set(found.map(({ place }) => place))].map(
        place => place.location,
      ),
    ),
  };
}

// The place of each town of a country that can be told.
function placeFinder(
  towns: readonly Town[],
): (town: Town) => NamedPlace | undefined {
  const neighbors = neighborsByPrefix(towns);
  const mapped = followsMap(towns, neighbors);
  return town => {
    const near = mapped ? neighborsOf(town, neighbors) : [];
    if (near.length > 0) {
      return nearNeighbors(town, near);
    }
    return town.partly ? undefined : clearlyLargest(town);
  };
}

/** What is known of the place of each area code of a country, in the order given. */
export function locate(
  areas: readonly Area[],
  names: Gazetteer,
): readonly Placed[] {
  const regionNames = namesOfRegions(areas, names);
  const all = areas.map(area => read(area, names, regionNames));
  const placeOf = placeFinder(all.flatMap(named => named.towns));
  return all.map(named => {
    const found = named.towns.flatMap(town => {
      const place = placeOf(town);
      return place === undefined ? [] : [{ place, numbers: town.numbers }];
    });
    // The only area code of a country serves all of it.
    const places =
      found.length === 0 && all.length === 1
        ? names.all.map(place => ({ place, numbers: 1 }))
        : found;
    return {
      areaCode: named.area.areaCode,
      located: located(named, places, names),
    };
  });
}
