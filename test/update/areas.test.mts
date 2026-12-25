import { describe, expect, it } from 'vitest';
import { findAreas } from '../../update/areas.mts';
import type { CallingCode, Range } from '../../update/ranges.mts';

const TRUNK: CallingCode = {
  countryCode: '49',
  countries: ['DE'],
  hasTrunkPrefix: true,
};
const NO_TRUNK: CallingCode = { ...TRUNK, hasTrunkPrefix: false };

const range = (
  prefix: string,
  place: string,
  fields: Partial<Range> = {},
): Range => ({
  digits: Array.from(prefix),
  length: 8,
  geographic: true,
  fixed: true,
  countries: ['DE'],
  ...(place === '' ? {} : { place }),
  ...fields,
});

const codes = (code: CallingCode, ranges: readonly Range[]) =>
  findAreas(code, ranges).areas.map(area => [
    area.areaCode,
    ...area.places.map(place => place.name),
  ]);

describe('findAreas', () => {
  it('takes the length of the area code that the source gives', () => {
    const ranges = [
      range('304', 'Berlin', { areaCodeLength: 2, firstGroup: 3 }),
      range('33203', 'Kleinmachnow', { areaCodeLength: 5 }),
      range('15', '', { geographic: false }),
      range('40', 'Hamburg'),
    ];
    expect(codes(TRUNK, ranges)).toEqual([
      ['30', 'Berlin'],
      ['33203', 'Kleinmachnow'],
    ]);
  });

  it('else takes the first group people write, where there is a trunk prefix or in Italy', () => {
    const ranges = [
      range('304', 'Berlin', { firstGroup: 2 }),
      range('40', 'Hamburg'),
    ];
    expect(codes(TRUNK, ranges)).toEqual([['30', 'Berlin']]);
    expect(codes({ ...NO_TRUNK, countryCode: '39' }, ranges)).toEqual([
      ['30', 'Berlin'],
    ]);
  });

  it('else takes the shortest leading digits whose numbers share one place, at most four', () => {
    const ranges = [
      range('21', 'Lisbon', { firstGroup: 3 }),
      range('221', 'Porto'),
      range('222', 'Braga'),
      range('55551', 'Faro'),
      range('55552', 'Evora'),
      range('9', '', { geographic: false }),
    ];
    expect(codes(NO_TRUNK, ranges)).toEqual([
      ['21', 'Lisbon'],
      ['221', 'Porto'],
      ['222', 'Braga'],
    ]);
  });

  it('names the place with the most numbers first, and then by name', () => {
    const areaCodeLength = 2;
    const ranges = [
      range('301', 'Potsdam', { areaCodeLength }),
      range('302', 'Berlin', { areaCodeLength }),
      range('30', 'Spandau', { areaCodeLength, length: 9 }),
    ];
    expect(codes(TRUNK, ranges)).toEqual([
      ['30', 'Spandau', 'Berlin', 'Potsdam'],
    ]);
  });

  it('takes the places of the fixed lines, when an area code has any', () => {
    const areaCodeLength = 2;
    const { areas } = findAreas(TRUNK, [
      range('19', 'Bavaria', { areaCodeLength, fixed: false, length: 9 }),
      range('193', 'Campinas', { areaCodeLength }),
      range('20', 'Saxony', { areaCodeLength, fixed: false }),
    ]);
    expect(areas.map(area => area.places)).toEqual([
      [{ name: 'Campinas', numbers: 100_000 }],
      [{ name: 'Saxony', numbers: 1_000_000 }],
    ]);
  });

  it('drops an area code that nearly none of the numbers under it have', () => {
    const ranges = [
      range('31', 'Hebei', { areaCodeLength: 2, length: 4 }),
      range('311', 'Shijiazhuang', { areaCodeLength: 3 }),
    ];
    expect(codes(TRUNK, ranges)).toEqual([['311', 'Shijiazhuang']]);
  });

  it('gives the countries that share an area code one area each, and the shortest prefix that tells them apart', () => {
    const code: CallingCode = {
      countryCode: '39',
      countries: ['IT', 'VA'],
      hasTrunkPrefix: false,
    };
    const areaCodeLength = 2;
    const { areas, routes } = findAreas(code, [
      range('06', 'Rome', { areaCodeLength, countries: ['IT'], length: 10 }),
      range('06698', 'Vatican City', { areaCodeLength, countries: ['VA'] }),
      range('3', '', { geographic: false, countries: ['IT'] }),
      range('5', 'Shared', { areaCodeLength: 1, countries: ['IT', 'VA'] }),
    ]);
    expect(areas.map(area => [area.areaCode, area.country])).toEqual([
      ['06', 'IT'],
      ['06', 'VA'],
      ['5', 'IT'],
      ['5', 'VA'],
    ]);
    expect(routes).toEqual([
      { prefix: '06', areaCode: '06', countries: ['IT'] },
      { prefix: '066', areaCode: '06', countries: ['VA'] },
      { prefix: '5', areaCode: '5', countries: ['IT', 'VA'] },
    ]);
  });

  it('says where the numbers of an area code are of none', () => {
    const { routes } = findAreas(TRUNK, [
      range('30', 'Berlin', { areaCodeLength: 2 }),
      range('309', '', { geographic: false }),
    ]);
    expect(routes).toEqual([
      { prefix: '30', areaCode: '30', countries: ['DE'] },
      { prefix: '309', countries: ['DE'] },
    ]);
  });
});
