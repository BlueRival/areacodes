// The index on a small set of records made for these tests.

import { describe, expect, it } from 'vitest';
import { InvalidInputError } from '../../src/errors';
import { buildIndex, find, nearest } from '../../src/search';
import type { AreaCode } from '../../src/types';

const DENVER = { latitude: 39.7392, longitude: -104.9903 };
const BOULDER = { latitude: 40.015, longitude: -105.2705 };
const TORONTO = { latitude: 43.6532, longitude: -79.3832 };

const DENVER_720: AreaCode = {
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
    areaCode: '416',
    type: 'geographic',
    country: 'CA',
    region: 'ON',
    regionName: 'Ontario',
    city: 'Toronto',
    location: TORONTO,
    overlays: [],
  },
  { areaCode: '800', type: 'toll-free', overlays: [] },
];

const index = buildIndex(RECORDS);
const codes = (records: readonly AreaCode[]): readonly string[] =>
  records.map(record => record.areaCode);

describe('buildIndex', () => {
  it('lists every record, in the order of the area codes', () => {
    expect(codes(index.all)).toEqual(['303', '416', '720', '800']);
  });

  it('finds a record by its area code', () => {
    expect(index.byCode.get('416')?.city).toBe('Toronto');
    expect(index.byCode.get('999')).toBeUndefined();
  });

  it('freezes every record, its location and its overlays', () => {
    const record = index.byCode.get('720');
    expect(Object.isFrozen(record)).toBe(true);
    expect(Object.isFrozen(record?.location)).toBe(true);
    expect(Object.isFrozen(record?.overlays)).toBe(true);
    expect(Object.isFrozen(index.all)).toBe(true);
  });

  it('leaves the records it was given as they were', () => {
    expect(Object.isFrozen(DENVER_720)).toBe(false);
    expect(Object.isFrozen(DENVER)).toBe(false);
  });
});

describe('find', () => {
  it.each([
    [{}, ['303', '416', '720', '800']],
    [{ type: 'toll-free' as const }, ['800']],
    [{ country: 'CA' }, ['416']],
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
  it('sorts the codes that have a location by distance, nearest first', () => {
    const found = nearest(index, DENVER, {});
    expect(found.map(item => item.areaCode.areaCode)).toEqual([
      '720',
      '303',
      '416',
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

  it('sorts codes at the same distance by area code', () => {
    const twins = buildIndex([{ ...DENVER_720, areaCode: '983' }, DENVER_720]);
    const found = nearest(twins, DENVER, {});
    expect(found.map(item => item.areaCode.areaCode)).toEqual(['720', '983']);
  });

  it('accepts the poles and the antimeridian', () => {
    expect(nearest(index, { latitude: 90, longitude: 180 }, {})).toHaveLength(
      3,
    );
    expect(nearest(index, { latitude: -90, longitude: -180 }, {})).toHaveLength(
      3,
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
