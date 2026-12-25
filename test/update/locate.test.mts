import { describe, expect, it } from 'vitest';
import {
  type Admin1,
  gazetteer,
  type Located,
  locate,
  type NamedPlace,
} from '../../update/locate.mts';

type At = readonly [latitude: number, longitude: number];

const place = (
  name: string,
  [latitude, longitude]: At,
  fields: Partial<NamedPlace> = {},
): NamedPlace => ({
  name,
  asciiName: name,
  alternateNames: [],
  country: 'DE',
  admin1: '1',
  location: { latitude, longitude },
  population: 1000,
  ...fields,
});

const REGIONS: readonly Admin1[] = [
  { country: 'DE', admin1: '1', name: 'Bavaria', isoCode: 'BY' },
  { country: 'DE', admin1: '2', name: 'Saxony' },
];

const find = (
  areas: Readonly<Record<string, readonly string[]>>,
  places: readonly NamedPlace[],
  regions: readonly Admin1[] = REGIONS,
): ReadonlyMap<string, Located> =>
  new Map(
    locate(
      Object.entries(areas).map(([areaCode, names]) => ({
        areaCode,
        country: 'DE',
        // A name with a number behind a colon has that many numbers.
        places: names.map(text => {
          const [name = '', numbers = '100'] = text.split(':');
          return { name, numbers: Number(numbers) };
        }),
      })),
      gazetteer(places, regions),
    ).map(({ areaCode, located }) => [areaCode, located]),
  );

describe('locate', () => {
  it('names the most populous town its city, at the middle of its towns, in its state', () => {
    const found = find({ a89: ['Munich', 'Dachau'], a90: ['Nuremberg'] }, [
      place('München', [48, 11], {
        alternateNames: ['Munich'],
        population: 1_000_000,
      }),
      place('Dachau', [50, 11]),
      place('Nuremberg', [49, 12], { admin1: '2' }),
    ]);
    const munich = found.get('a89');
    expect(munich).toMatchObject({
      region: 'BY',
      regionName: 'Bavaria',
      city: 'München',
    });
    expect(munich?.location?.latitude).toBeCloseTo(49, 1);
    expect(found.get('a90')).toMatchObject({ regionName: 'Saxony' });
    expect(found.get('a90')).not.toHaveProperty('region');
  });

  it('takes the state the source writes behind the name of the town', () => {
    const towns = [
      place('Neustadt', [48, 11]),
      place('Neustadt', [51, 14], { admin1: '2' }),
    ];
    const other = ['Nowhere'];
    expect(
      find({ 1: ['Neustadt - Saxony'], 2: other }, towns).get('1'),
    ).toMatchObject({ regionName: 'Saxony', city: 'Neustadt' });
    expect(
      find({ 1: ['Neustadt (Coburg), Bavaria'], 2: other }, towns).get('1'),
    ).toMatchObject({ regionName: 'Bavaria' });
  });

  it('gives a town no location when it is not clear which place it is', () => {
    const found = find({ 1: ['Neustadt'], 2: ['Nowhere'], 3: ['Bigstadt'] }, [
      place('Neustadt', [48, 11]),
      place('Neustadt', [51, 14], { population: 3000 }),
      place('Bigstadt', [48, 11]),
      place('Bigstadt', [51, 14], { population: 4000 }),
    ]);
    expect(found.get('1')).toEqual({ city: 'Neustadt' });
    expect(found.get('2')).toEqual({ city: 'Nowhere' });
    expect(found.get('3')?.location?.latitude).toBe(51);
  });

  it('names no city that only a few of the numbers are in', () => {
    const found = find({ 1: ['Dachau:100', 'Munich:9', 'Freising:10'] }, [
      place('Munich', [48, 11], { population: 1_000_000 }),
      place('Freising', [48, 12], { population: 5000 }),
      place('Dachau', [48, 13]),
    ]);
    expect(found.get('1')?.city).toBe('Freising');
  });

  it('reads the name of a state next to its towns as the state', () => {
    const towns = [
      place('Dresden', [51, 13], {
        alternateNames: ['Saxony'],
        admin1: '2',
        population: 500_000,
      }),
      place('Leipzig', [51, 12], { admin1: '2', population: 400_000 }),
      place('Elsewhere', [50, 12]),
    ];
    const other = ['Elsewhere'];
    expect(
      find({ 1: ['Saxony', 'Leipzig - Saxony'], 2: other }, towns).get('1'),
    ).toMatchObject({ city: 'Leipzig' });
    expect(find({ 1: ['Saxony'], 2: other }, towns).get('1')).toMatchObject({
      city: 'Dresden',
    });
  });

  it('knows only the state when the source names no town', () => {
    const found = find(
      {
        1: ['Bavaria'],
        2: ['Bavaria'],
        3: ['Bavaria'],
        4: ['Southern part'],
        5: ['A/B'],
      },
      [
        place('Bavaria', [1, 1]),
        place('Munich', [48, 11], { population: 1000 }),
      ],
    );
    expect(found.get('1')).toEqual({ region: 'BY', regionName: 'Bavaria' });
    expect(found.get('4')).toEqual({});
    expect(found.get('5')).toEqual({});
  });

  it('takes a state that is a city for the city, however many codes have its name', () => {
    const names = ['Bavaria'];
    const found = find({ 1: names, 2: names, 3: names }, [
      place('Bavaria', [48, 11], { population: 9_000_000 }),
      place('Suburb', [48, 12]),
    ]);
    expect(found.get('1')).toMatchObject({ city: 'Bavaria' });
  });

  it('places the only area code of a country in the middle of all of it', () => {
    const found = find({ 1: ['All of it'] }, [
      place('North', [10, 5]),
      place('South', [8, 5], { population: 5000 }),
    ]);
    expect(found.get('1')?.city).toBe('South');
    expect(found.get('1')?.location?.latitude).toBeCloseTo(9, 1);
  });

  // Four towns near each other for 1x, and four each for 2x and 3x, far away.
  const NORTH = ['Aa', 'Ab', 'Ac', 'Ad'].map((name, index) =>
    place(name, [53 + index / 10, 10]),
  );
  const SOUTH = ['Ba', 'Bb', 'Bc', 'Bd'].map((name, index) =>
    place(name, [43 + index / 10, 10]),
  );
  const EAST = ['Ca', 'Cb', 'Cc', 'Cd'].map((name, index) =>
    place(name, [48 + index / 10, 40]),
  );
  const MAPPED = {
    31: ['Ca'],
    32: ['Cb'],
    33: ['Cc'],
    34: ['Cd'],
    11: ['Aa'],
    12: ['Ab'],
    13: ['Ac'],
    14: ['Ad'],
    21: ['Ba'],
    22: ['Bb'],
    23: ['Bc'],
    24: ['Bd'],
  };

  it('takes the place nearest to those whose area codes start alike', () => {
    const found = find({ ...MAPPED, 15: ['Neustadt'], 25: ['Neustadt'] }, [
      ...NORTH,
      ...SOUTH,
      ...EAST,
      place('Neustadt', [53, 10.1]),
      place('Neustadt', [43, 10.1], { population: 9_000_000 }),
    ]);
    expect(found.get('15')?.location?.latitude).toBe(53);
    expect(found.get('25')?.location?.latitude).toBe(43);
  });

  it('leaves out a place far away from all of them', () => {
    const found = find({ ...MAPPED, 15: ['Faraway'] }, [
      ...NORTH,
      ...SOUTH,
      ...EAST,
      place('Faraway', [43, 10]),
    ]);
    expect(found.get('15')).toEqual({ city: 'Faraway' });
  });

  it('reads a name without its last word only where the places near it confirm it', () => {
    const towns = [...NORTH, ...SOUTH, ...EAST, place('Elze', [53.1, 10.1])];
    expect(
      find({ ...MAPPED, 15: ['Elze Leine'] }, towns).get('15'),
    ).toMatchObject({ city: 'Elze', location: { latitude: 53.1 } });
    expect(
      find({ 15: ['Elze Leine'], 4: ['Nowhere'] }, towns).get('15'),
    ).toEqual({ city: 'Elze Leine' });
  });
});
