import { describe, expect, it } from 'vitest';
import type { NumberPlan } from '../../update/plans.mts';
import type { Range } from '../../update/ranges.mts';
import { buildWorld, type WorldSources } from '../../update/world.mts';

const plan = (countryCode: string, country?: string): NumberPlan => ({
  countryCode,
  ...(country === undefined ? {} : { country }),
  pattern: '\\d+',
  lengths: [10],
});

const range = (prefix: string, country: string, place?: string): Range => ({
  digits: Array.from(prefix),
  length: 10,
  geographic: place !== undefined,
  fixed: true,
  ...(place === undefined ? {} : { areaCodeLength: 2, place }),
  countries: [country],
});

const place = (country: string, name: string, latitude: number) => ({
  name,
  asciiName: name,
  alternateNames: [],
  country,
  admin1: '07',
  location: { latitude, longitude: 12.4853912 },
  population: 1000,
});

const SOURCES: WorldSources = {
  codes: [
    { countryCode: '1', countries: ['US'], hasTrunkPrefix: true },
    { countryCode: '39', countries: ['IT', 'VA'], hasTrunkPrefix: false },
    { countryCode: '47', countries: ['NO'], hasTrunkPrefix: false },
    { countryCode: '800', countries: [], hasTrunkPrefix: false },
  ],
  ranges: new Map([
    [
      '39',
      [
        range('06', 'IT', 'Rome'),
        range('06698', 'VA', 'Vatican City'),
        range('02', 'IT', 'Milan'),
        range('09', 'IT', 'Unknown'),
        range('08', 'IT', 'Southern part'),
        range('378', 'VA'),
        range('379', 'VA'),
      ],
    ],
  ]),
  plans: [
    {
      ...plan('1', 'US'),
      internationalPrefix: '011',
      nationalPrefix: '1',
      nationalPrefixTransform: '$1',
    },
    plan('39', 'IT'),
    plan('39', 'VA'),
    plan('47', 'NO'),
    plan('800'),
    plan('881'),
  ],
  places: [
    place('IT', 'Rome', 41.8919312),
    place('IT', 'Milan', 45.46),
    place('VA', 'Vatican City', 41.9),
  ],
  regions: [{ country: 'IT', admin1: '07', name: 'Lazio', isoCode: '62' }],
};

describe('buildWorld', () => {
  const world = buildWorld(SOURCES);

  it('has a row for each country, with its area codes by state', () => {
    expect(world.countries).toEqual([
      ['1', 'US', null, []],
      [
        '39',
        'IT',
        [45.46, 12.48539],
        [
          [
            null,
            null,
            [
              ['08', null],
              ['09', 'Unknown'],
            ],
          ],
          [
            '62',
            'Lazio',
            [
              ['02', 'Milan', 45.46, 12.48539],
              ['06', 'Rome', 41.89193, 12.48539],
            ],
          ],
        ],
      ],
      [
        '39',
        'VA',
        [41.9, 12.48539],
        [[null, null, [['06', 'Vatican City', 41.9, 12.48539]]]],
      ],
      ['47', 'NO', null, []],
    ]);
  });

  it('keeps only the routes that the area codes do not imply, those alike in one row', () => {
    expect(world.routes).toEqual([
      ['39', null, 'IT', ''],
      ['39', '06', 'IT', '06'],
      ['39', '06', 'VA', '066'],
      ['39', null, 'VA', '3'],
    ]);
  });

  it('has a row for each country code of no country, and for each plan', () => {
    expect(world.services).toEqual([
      ['800', 'toll-free'],
      ['881', 'non-geographic'],
    ]);
    expect(world.plans.slice(0, 2)).toEqual([
      ['1', 'US', [10], '\\d+', '011', '1', '$1'],
      ['39', 'IT', [10], '\\d+', null, null, null],
    ]);
  });
});
