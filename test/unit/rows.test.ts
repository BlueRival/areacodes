// The rows of the data module become the records the library returns.

import { describe, expect, it } from 'vitest';
import { AREA_CODES } from '../../src/records';
import { type Row, toAreaCode } from '../../src/rows';

describe('toAreaCode', () => {
  it('gives every field of a code that has them all', () => {
    const row: Row = [
      '303',
      'geographic',
      'US',
      'CO',
      'Colorado',
      'Denver',
      [39.7, -105],
      ['720', '983'],
    ];
    expect(toAreaCode(row)).toStrictEqual({
      countryCode: '1',
      areaCode: '303',
      type: 'geographic',
      country: 'US',
      region: 'CO',
      regionName: 'Colorado',
      city: 'Denver',
      location: { latitude: 39.7, longitude: -105 },
      overlays: ['720', '983'],
    });
  });

  it('leaves out each field a code does not have', () => {
    const row: Row = ['800', 'toll-free', null, null, null, null, null, []];
    expect(toAreaCode(row)).toStrictEqual({
      countryCode: '1',
      areaCode: '800',
      type: 'toll-free',
      overlays: [],
    });
  });

  it('keeps the fields in the order of the README', () => {
    const row: Row = [
      '684',
      'geographic',
      'AS',
      null,
      null,
      'Pago Pago',
      [-14.27, -170.7],
      [],
    ];
    expect(Object.keys(toAreaCode(row))).toEqual([
      'countryCode',
      'areaCode',
      'type',
      'country',
      'city',
      'location',
      'overlays',
    ]);
  });
});

describe('AREA_CODES', () => {
  it('holds one record per row of the data module, in the order of the codes', () => {
    const codes = AREA_CODES.map(record => record.areaCode ?? '');
    expect(codes.length).toBeGreaterThan(400);
    expect(codes).toEqual(codes.toSorted((a, b) => a.localeCompare(b)));
    expect(new Set(codes).size).toBe(codes.length);
  });
});
