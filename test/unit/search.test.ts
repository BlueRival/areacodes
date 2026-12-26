// The index on a small set of records made for these tests.

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { InvalidInputError } from '../../src/errors';
import { buildIndex, find, nearest, ofNumber } from '../../src/search';
import type { RouteRow } from '../../src/phone';
import { RECORDS as WORLD } from '../../src/records';
import type { AreaCode } from '../../src/types';

const DENVER = { latitude: 39.7392, longitude: -104.9903 };
const BOULDER = { latitude: 40.015, longitude: -105.2705 };
const SINGAPORE = { latitude: 1.28967, longitude: 103.85007 };
const TORONTO = { latitude: 43.6532, longitude: -79.3832 };

const DENVER_720: AreaCode = {
  countryCode: '1',
  areaCode: '720',
  type: 'geographic',
  country: 'US',
  region: 'CO',
  regionName: 'Colorado',
  city: 'Denver',
  location: DENVER,
  overlays: ['303'],
};

const RECORDS: readonly AreaCode[] = [
  DENVER_720,
  {
    countryCode: '1',
    areaCode: '303',
    type: 'geographic',
    country: 'US',
    region: 'CO',
    regionName: 'Colorado',
    city: 'Boulder',
    location: BOULDER,
    overlays: ['720'],
  },
  {
    countryCode: '1',
    areaCode: '416',
    type: 'geographic',
    country: 'CA',
    region: 'ON',
    regionName: 'Ontario',
    city: 'Toronto',
    location: TORONTO,
    overlays: [],
  },
  { countryCode: '1', areaCode: '800', type: 'toll-free', overlays: [] },
  {
    countryCode: '1',
    type: 'country',
    country: 'CA',
    location: TORONTO,
    overlays: [],
  },
  {
    countryCode: '65',
    type: 'country',
    country: 'SG',
    location: SINGAPORE,
    overlays: [],
  },
];

const index = buildIndex(RECORDS, []);
// The area code of each record, or the country of the record of a whole country.
const codes = (records: readonly AreaCode[]): readonly string[] =>
  records.map(record => record.areaCode ?? record.country ?? '');

// 6 is in Italy and the Vatican, and in Japan. A number that starts with 6698 is of the Vatican.
const shared = {
  records: [
    ['39', '6', 'IT'],
    ['39', '6', 'VA'],
    ['39', undefined, 'IT'],
    ['39', undefined, 'VA'],
    ['81', '6', 'JP'],
    ['47', undefined, 'SJ'],
    ['47', undefined, 'NO'],
  ].map(([countryCode = '', areaCode, country = '']): AreaCode => ({
    countryCode,
    ...(areaCode === undefined ? {} : { areaCode }),
    type: areaCode === undefined ? 'country' : 'geographic',
    country,
    overlays: [],
  })),
  routes: [
    ['39', '6', 'IT', '6'],
    ['39', '6', 'VA', '6698'],
    ['39', null, 'IT', ' 3'],
    ['39', '7', 'IT', '7'],
  ] satisfies readonly RouteRow[],
};

describe('ofNumber', () => {
  const world = buildIndex([...RECORDS, ...shared.records], shared.routes);

  it.each([
    ['1', '3035550100', ['303 US']],
    ['1', '2005550100', []],
    ['39', '612345678', ['6 IT']],
    ['39', '669812345', ['6 VA']],
    ['39', '3123456789', [' IT']],
    ['39', '7123456789', []],
    ['47', '40612345', [' NO', ' SJ']],
    ['65', '61234567', [' SG']],
    ['999', '1234567', []],
  ])('gives the records of +%s %s', (countryCode, digits, expected) => {
    expect(
      ofNumber(world, { countryCode, digits }).map(
        ({ areaCode = '', country = '' }) => `${areaCode} ${country}`,
      ),
    ).toEqual(expected);
  });
});

describe('buildIndex', () => {
  it('lists every record, by country code and then by area code', () => {
    expect(codes(index.all)).toEqual(['CA', '303', '416', '720', '800', 'SG']);
  });

  it('finds the records of an area code, in every country that has it', () => {
    expect(find(index, { areaCode: '416' })).toMatchObject([
      { city: 'Toronto' },
    ]);
    expect(find(index, { areaCode: '999' })).toEqual([]);
    const { records } = shared;
    const both = buildIndex(records, []);
    expect(find(both, { areaCode: '6' }).map(record => record.country)).toEqual(
      ['IT', 'VA', 'JP'],
    );
    expect(find(both, { areaCode: '6', country: 'JP' })).toMatchObject([
      { countryCode: '81' },
    ]);
  });

  it('freezes every record, its location and its overlays', () => {
    const [record] = find(index, { areaCode: '720' });
    expect(Object.isFrozen(record)).toBe(true);
    expect(Object.isFrozen(record?.location)).toBe(true);
    expect(Object.isFrozen(record?.overlays)).toBe(true);
    expect(Object.isFrozen(index.all)).toBe(true);
  });

  it('takes two records that differ in nothing it sorts by', () => {
    const { records } = shared;
    const twice = records.flatMap(({ countryCode, type, overlays }) => [
      { countryCode, type, overlays },
      { countryCode, type, overlays },
    ]);
    expect(buildIndex(twice, []).all).toHaveLength(2 * records.length);
  });

  it('leaves the records it was given as they were', () => {
    expect(Object.isFrozen(DENVER_720)).toBe(false);
    expect(Object.isFrozen(DENVER)).toBe(false);
  });
});

describe('find', () => {
  it.each([
    [{}, ['CA', '303', '416', '720', '800', 'SG']],
    [{ type: 'toll-free' as const }, ['800']],
    [{ country: 'CA' }, ['CA', '416']],
    [{ type: 'country' as const }, ['CA', 'SG']],
    [{ countryCode: '65' }, ['SG']],
    [{ areaCode: '416' }, ['416']],
    [{ areaCode: '303', country: 'US' }, ['303']],
    [{ areaCode: '303', country: 'CA' }, []],
    [{ areaCode: '999' }, []],
    [{ region: 'CO' }, ['303', '720']],
    [{ city: 'denVER' }, ['720']],
    [{ country: 'US', region: 'CO', city: 'Boulder' }, ['303']],
    [{ country: 'CA', region: 'CO' }, []],
    [{ country: 'MX' }, []],
  ])('finds %j', (query, expected) => {
    expect(codes(find(index, query))).toEqual(expected);
  });
});

describe('nearest', () => {
  it('sorts the codes that have a location by distance, and gives a country only when none of its codes has one', () => {
    const found = nearest(index, DENVER, {});
    expect(codes(found.map(item => item.areaCode))).toEqual([
      '720',
      '303',
      '416',
      'SG',
    ]);
    expect(found[0]?.distanceKm).toBe(0);
  });

  it('measures the distance on the earth in kilometers', () => {
    const found = nearest(index, DENVER, { region: 'CO' });
    // Denver to Boulder is about 39 km along the great circle.
    expect(found[1]?.distanceKm).toBeCloseTo(39.2, 0);
  });

  it('returns at most limit codes', () => {
    expect(nearest(index, TORONTO, { limit: 1 })).toHaveLength(1);
  });

  it('applies the query', () => {
    const found = nearest(index, DENVER, { country: 'CA' });
    expect(found.map(item => item.areaCode.areaCode)).toEqual(['416']);
  });

  it('applies the query with a limit too', () => {
    const inCity = nearest(index, DENVER, { city: 'TORONTO', limit: 5 });
    expect(inCity.map(item => item.areaCode.areaCode)).toEqual(['416']);
    expect(nearest(index, DENVER, { country: 'SG', limit: 1 })).toMatchObject([
      { areaCode: { countryCode: '65' } },
    ]);
  });

  it('sorts codes at the same distance by area code', () => {
    const twins = buildIndex(
      [{ ...DENVER_720, areaCode: '983' }, DENVER_720],
      [],
    );
    expect(
      nearest(twins, DENVER, {}).map(item => item.areaCode.areaCode),
    ).toEqual(['720', '983']);
    expect(
      nearest(twins, DENVER, { limit: 1 }).map(item => item.areaCode.areaCode),
    ).toEqual(['720']);
  });

  it('gives with a limit the first ones of the whole list, from any point', async () => {
    const world = buildIndex(WORLD, []);
    const point = fc.record({
      latitude: fc.double({ min: -90, max: 90, noNaN: true }),
      longitude: fc.double({ min: -180, max: 180, noNaN: true }),
    });
    await fc.assert(
      fc.property(point, fc.integer({ min: 1, max: 9 }), (from, limit) => {
        expect(nearest(world, from, { limit })).toEqual(
          nearest(world, from, {}).slice(0, limit),
        );
      }),
      { numRuns: 40 },
    );
  });

  it('looks from the poles in the only direction there is', () => {
    const [north] = nearest(
      index,
      { latitude: 90, longitude: 0 },
      { limit: 1 },
    );
    const [south] = nearest(
      index,
      { latitude: -90, longitude: 0 },
      { limit: 1 },
    );
    expect(north?.areaCode.areaCode).toBe('416');
    expect(south?.areaCode.country).toBe('SG');
  });

  it('accepts the poles and the antimeridian', () => {
    expect(nearest(index, { latitude: 90, longitude: 180 }, {})).toHaveLength(
      4,
    );
    expect(nearest(index, { latitude: -90, longitude: -180 }, {})).toHaveLength(
      4,
    );
  });

  it.each([
    [{ latitude: 90.5, longitude: 0 }, {}],
    [{ latitude: -91, longitude: 0 }, {}],
    [{ latitude: 0, longitude: 180.5 }, {}],
    [{ latitude: 0, longitude: -181 }, {}],
    [{ latitude: Number.NaN, longitude: 0 }, {}],
    [DENVER, { limit: 0 }],
    [DENVER, { limit: 1.5 }],
  ])('refuses the point %j with the options %j', (point, options) => {
    expect(() => nearest(index, point, options)).toThrow(InvalidInputError);
  });
});
