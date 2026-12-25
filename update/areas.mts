// Finds the area codes of a country code in its ranges of numbers, and which countries and area
// code the numbers of each prefix belong to.
//
// Where the source gives the length of the area code, or a country writes it as a group behind a
// trunk prefix, the area code is that many digits. In a country that has no separate area code,
// it is the shortest leading digits whose numbers all belong to one named place.

import { firstOrder, groupBy } from './group.mts';
import type { CallingCode, Range } from './ranges.mts';

/** The name the source has for a place, and how many numbers of an area code are there. */
export interface PlaceName {
  readonly name: string;
  readonly numbers: number;
}

/** An area code in a country, with its places. */
export interface Area {
  readonly areaCode: string;
  readonly country: string;
  /** The name with the most numbers first. */
  readonly places: readonly PlaceName[];
}

/** The numbers that start with the prefix belong to the area code, or only to the countries. */
export interface Route {
  readonly prefix: string;
  readonly areaCode?: string;
  readonly countries: readonly string[];
}

export interface Areas {
  readonly areas: readonly Area[];
  /** For the longest prefix that a number starts with. A number with none is of the main country. */
  readonly routes: readonly Route[];
}

// The numbers of one prefix, with every digit known.
interface Block {
  readonly prefix: string;
  /** How many numbers it has. */
  readonly weight: number;
  readonly range: Range;
}

interface Labeled {
  readonly prefix: string;
  readonly route: Omit<Route, 'prefix'>;
  readonly place?: string;
  readonly fixed: boolean;
  readonly weight: number;
}

// Italy keeps the 0 of its area codes, so it has no trunk prefix, but it has area codes.
const AREA_CODES_WITHOUT_TRUNK_PREFIX = new Set(['39']);

const MAX_LEADING_DIGITS = 4;

// An area code with a smaller share of the numbers that start with it than this is a mistake in
// the source: the others have a longer code.
const MIN_SHARE = 0.001;

const routeKey = (route: Omit<Route, 'prefix'>): string =>
  `${route.areaCode ?? ''}|${route.countries.join(',')}`;

// Each head with each of the digits behind it.
const extended = (
  heads: readonly string[],
  digits: string,
): readonly string[] =>
  heads.flatMap(head => Array.from(digits, digit => head + digit));

function blocksOf(range: Range): readonly Block[] {
  const prefixes = range.digits.reduce<readonly string[]>(
    (heads, digits) => extended(heads, digits),
    [''],
  );
  return prefixes.map(prefix => ({
    prefix,
    weight: 10 ** (range.length - prefix.length),
    range,
  }));
}

const total = (items: readonly { readonly weight: number }[]): number =>
  items.reduce((sum, item) => sum + item.weight, 0);

// The groups of items by their key, the one with the most weight first.
function byWeight<Item extends { readonly weight: number }>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): readonly (readonly [string, readonly Item[]])[] {
  return [...groupBy(items, keyOf)].toSorted(([left, first], [right, second]) =>
    firstOrder(total(second) - total(first), left.localeCompare(right)),
  );
}

const placed = (block: Block): boolean =>
  block.range.geographic && block.range.place !== undefined;

const ownerOf = ({ range }: Block): string =>
  JSON.stringify([range.countries, range.place]);

// The shortest leading digits of a block whose numbers with a place all have the same one. More
// digits than an area code has say how the numbers were handed out, not where they are.
function shortestCode(
  block: Block,
  owners: ReadonlyMap<string, ReadonlySet<string>>,
): string | undefined {
  const longest = Math.min(block.prefix.length, MAX_LEADING_DIGITS);
  return Array.from({ length: longest }, (_, index) =>
    block.prefix.slice(0, index + 1),
  ).find(prefix => owners.get(prefix)?.size === 1);
}

function ownersByPrefix(
  blocks: readonly Block[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const owners = new Map<string, Set<string>>();
  for (const block of blocks.filter(placed)) {
    for (let size = 1; size <= block.prefix.length; size += 1) {
      const prefix = block.prefix.slice(0, size);
      const known = owners.get(prefix) ?? new Set();
      owners.set(prefix, known.add(ownerOf(block)));
    }
  }
  return owners;
}

type CodeOf = (block: Block) => string | undefined;

// How the area code of a block is read, for the whole country code.
function areaCodeReader(code: CallingCode, blocks: readonly Block[]): CodeOf {
  const ranges = blocks.filter(placed).map(block => block.range);
  if (ranges.some(range => range.areaCodeLength !== undefined)) {
    return ({ prefix, range }) => prefix.slice(0, range.areaCodeLength ?? 0);
  }
  const written =
    code.hasTrunkPrefix ||
    AREA_CODES_WITHOUT_TRUNK_PREFIX.has(code.countryCode);
  if (written && ranges.some(range => range.firstGroup !== undefined)) {
    return ({ prefix, range }) => prefix.slice(0, range.firstGroup ?? 0);
  }
  const owners = ownersByPrefix(blocks);
  return block => shortestCode(block, owners);
}

interface Coded {
  readonly block: Block;
  readonly areaCode: string;
}

// The codes the source names a place for, without those that are a mistake.
function codesWithPlace(coded: readonly Coded[]): ReadonlySet<string> {
  const withPlace = coded.filter(({ block }) => placed(block));
  const codes = groupBy(withPlace, item => item.areaCode);
  const weightOf = (items: readonly Coded[]): number =>
    total(items.map(item => item.block));
  // The numbers under each code: its own, and those of the longer codes that start with it.
  const under = new Map<string, number>();
  for (const [code, items] of codes) {
    for (let size = 1; size <= code.length; size += 1) {
      const prefix = code.slice(0, size);
      under.set(prefix, (under.get(prefix) ?? 0) + weightOf(items));
    }
  }
  return new Set(
    [...codes]
      .filter(
        ([code, items]) =>
          weightOf(items) >= MIN_SHARE * (under.get(code) ?? 0),
      )
      .map(([code]) => code),
  );
}

// The area code each block has, where the source names a place for that code.
function label(blocks: readonly Block[], codeOf: CodeOf): readonly Labeled[] {
  const coded = blocks.map(block => ({
    block,
    areaCode: block.range.geographic ? (codeOf(block) ?? '') : '',
  }));
  const named = codesWithPlace(coded);
  return coded.map(({ block: { prefix, weight, range }, areaCode }) => ({
    prefix,
    weight,
    fixed: range.fixed,
    ...(range.place === undefined ? {} : { place: range.place }),
    route: {
      ...(areaCode !== '' && named.has(areaCode) ? { areaCode } : {}),
      countries: range.countries,
    },
  }));
}

interface Served {
  readonly areaCode: string;
  readonly country: string;
  readonly place: string;
  readonly fixed: boolean;
  readonly weight: number;
}

// The numbers of an area code, once for each country that has it.
function servedBy({ route, place, fixed, weight }: Labeled): readonly Served[] {
  const { areaCode, countries } = route;
  return areaCode === undefined || place === undefined
    ? []
    : countries.map(country => ({
        areaCode,
        country,
        place,
        fixed,
        weight,
      }));
}

// The places of the numbers of an area code, the one with the most numbers first. Those of its
// fixed lines, when it has any: of a mobile number the source often knows only the state.
function placesOf(items: readonly Served[]): readonly PlaceName[] {
  const fixed = items.filter(item => item.fixed);
  const best = fixed.length > 0 ? fixed : items;
  return byWeight(best, item => item.place).map(([name, own]) => ({
    name,
    numbers: total(own),
  }));
}

// The area code all the items are of, with their places.
const areaOf = (items: readonly Served[]): readonly Area[] =>
  items.slice(0, 1).map(({ areaCode, country }) => ({
    areaCode,
    country,
    places: placesOf(items),
  }));

function areasOf(labeled: readonly Labeled[]): readonly Area[] {
  const each = labeled.flatMap(servedBy);
  const byArea = groupBy(each, item => `${item.areaCode}|${item.country}`);
  return [...byArea.values()].flatMap(areaOf);
}

interface Node {
  readonly prefix: string;
  readonly items: readonly Labeled[];
  /** The route a number has when no longer prefix says another. */
  readonly inherited: string;
}

// The route of a prefix, when it is not the one it inherits: the one of all its numbers, or at
// an area code the one most of them have. Fewer digits than an area code never lead to it: the
// numbers that are not in use yet may get another one.
function ownRoute({ prefix, items, inherited }: Node): Route | undefined {
  const keys = new Set(items.map(item => routeKey(item.route)));
  const ofCode = items.filter(item => item.route.areaCode === prefix);
  const from = keys.size === 1 ? items : ofCode;
  const main = byWeight(from, item => routeKey(item.route))[0]?.[1][0];
  return main === undefined ||
    routeKey(main.route) === inherited ||
    prefix.length < (main.route.areaCode?.length ?? 0)
    ? undefined
    : { prefix, ...main.route };
}

function childrenOf(node: Node, inherited: string): readonly Node[] {
  const longer = node.items.filter(
    item => item.prefix.length > node.prefix.length,
  );
  const size = node.prefix.length + 1;
  return [...groupBy(longer, item => item.prefix.slice(0, size)).entries()].map(
    ([prefix, items]) => ({ prefix, items, inherited }),
  );
}

function routesOf(
  labeled: readonly Labeled[],
  main: Omit<Route, 'prefix'>,
): readonly Route[] {
  const routes: Route[] = [];
  const nodes: Node[] = [
    { prefix: '', items: labeled, inherited: routeKey(main) },
  ];
  for (let node = nodes.pop(); node !== undefined; node = nodes.pop()) {
    const own = node.prefix === '' ? undefined : ownRoute(node);
    if (own !== undefined) {
      routes.push(own);
    }
    const inherited = own === undefined ? node.inherited : routeKey(own);
    if (node.items.some(item => routeKey(item.route) !== inherited)) {
      nodes.push(...childrenOf(node, inherited));
    }
  }
  return routes.toSorted((left, right) =>
    left.prefix.localeCompare(right.prefix),
  );
}

/** The area codes of a country code, and the prefixes that say which one a number has. */
export function findAreas(code: CallingCode, ranges: readonly Range[]): Areas {
  const blocks = ranges.flatMap(blocksOf);
  const labeled = label(blocks, areaCodeReader(code, blocks));
  return {
    areas: areasOf(labeled).toSorted((left, right) =>
      firstOrder(
        left.areaCode.localeCompare(right.areaCode),
        left.country.localeCompare(right.country),
      ),
    ),
    routes: routesOf(labeled, { countries: code.countries.slice(0, 1) }),
  };
}
