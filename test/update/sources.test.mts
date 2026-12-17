import { describe, expect, it } from 'vitest';
import {
  geoNamesPlaces,
  nanpCountries,
  planCodes,
  rateCenters,
  exchangeAreas,
} from '../../update/sources.mts';

const PLAN_HEADER = [
  'NPA_ID',
  'USE',
  'LOCATION',
  'COUNTRY',
  'IN_SERVICE',
  'OVERLAY_COMPLEX',
  'SERVICE',
];

const plan = (...rows: readonly (readonly string[])[]) => [
  ['File Date', '12/16/2026'],
  PLAN_HEADER,
  ...rows,
];

describe('planCodes', () => {
  it('reads the codes of the NPA report by the names of its columns', () => {
    expect(
      planCodes(
        plan(
          ['303', 'G', 'CO', 'US', 'Y', '303/720/983', ''],
          ['564', 'G', 'WA', 'US', 'Y', '206/564, 360/564 ', ''],
          ['800', 'N', '', '', 'Y', '800/833', 'Toll-Free'],
          ['200', '', '', '', 'N', '', ''],
        ),
      ),
    ).toEqual([
      {
        code: '303',
        inService: true,
        geographic: true,
        tollFree: false,
        country: 'US',
        location: 'CO',
        overlayComplex: ['303', '720', '983'],
      },
      {
        code: '564',
        inService: true,
        geographic: true,
        tollFree: false,
        country: 'US',
        location: 'WA',
        overlayComplex: ['206', '564', '360'],
      },
      {
        code: '800',
        inService: true,
        geographic: false,
        tollFree: true,
        country: '',
        location: '',
        overlayComplex: ['800', '833'],
      },
      {
        code: '200',
        inService: false,
        geographic: false,
        tollFree: false,
        country: '',
        location: '',
        overlayComplex: [],
      },
    ]);
  });

  it('names the row and the field of a value it does not expect', () => {
    expect(() => planCodes(plan(['30', 'G', 'CO', 'US', 'Y', '', '']))).toThrow(
      /^the NPA report, row 3:\n.*\n.*NPA_ID/u,
    );
    expect(() =>
      planCodes(plan(['303', 'G', 'CO', 'US', 'maybe', '', ''])),
    ).toThrow(/IN_SERVICE/u);
    expect(() =>
      planCodes(plan(['303', 'G', 'CO', 'US', 'Y', '303;720', ''])),
    ).toThrow(/OVERLAY_COMPLEX/u);
  });

  it('stops when a column is missing, or the report has no header', () => {
    expect(() =>
      planCodes([['File Date', 'x'], PLAN_HEADER.slice(1), ['G']]),
    ).toThrow(/NPA_ID/u);
    expect(() => planCodes([['File Date', 'x']])).toThrow(
      'the NPA report has no header',
    );
  });
});

describe('rateCenters', () => {
  it('reads each rate center under its code and state', () => {
    expect(
      rateCenters([
        ['State', 'NPA', 'Rate Center Abbr', 'Rate Center Full Name'],
        ['CO', '303', 'DENVER', 'DENVER ZONE 01'],
      ]),
    ).toEqual([{ code: '303', region: 'CO', name: 'DENVER ZONE 01' }]);
  });

  it('stops at a rate center with no name', () => {
    expect(() =>
      rateCenters([
        ['State', 'NPA', 'Rate Center Full Name'],
        ['CO', '303', ''],
      ]),
    ).toThrow(/^the rate center report, row 2:/u);
  });
});

describe('exchangeAreas', () => {
  const header = [
    'NPA',
    'CO Code (NXX)',
    'Status',
    'Exchange Area',
    'Province',
  ];

  it('reads each exchange area in service once, under its code and province, and skips service codes, which have no province', () => {
    expect(
      exchangeAreas([
        header,
        ['', '', '', '', ''],
        ['204', '200', 'In Service', 'Winnipeg', 'MB'],
        ['204', '201', 'In Service', 'Winnipeg', 'MB'],
        ['204', '202', 'Available', '', ''],
        ['204', '310', 'In Service', '7 Digit Service', ''],
        ['431', '200', 'In Service', 'Winnipeg', 'MB'],
      ]),
    ).toEqual([
      { code: '204', region: 'MB', name: 'Winnipeg' },
      { code: '431', region: 'MB', name: 'Winnipeg' },
    ]);
  });

  it('stops at a code in service with no exchange area', () => {
    expect(() =>
      exchangeAreas([header, [], ['204', '200', 'In Service', '', 'MB']]),
    ).toThrow(/^the CNAC code report, row 3:/u);
  });
});

const geoNamesLine = (fields: {
  readonly name: string;
  readonly country: string;
  readonly latitude?: string;
  readonly population?: string;
}) =>
  [
    '1',
    fields.name,
    fields.name.normalize('NFD').replaceAll(/\p{M}/gu, ''),
    'other,names',
    fields.latitude ?? '45.5',
    '-73.6',
    'P',
    'PPLA2',
    fields.country,
    '',
    '10',
    '',
    '',
    '',
    fields.population ?? '1762949',
    '',
    '30',
    'America/Toronto',
    '2024-01-01',
  ].join('\t');

const placeAt = (fields: Parameters<typeof geoNamesLine>[0]) => () =>
  geoNamesPlaces(geoNamesLine(fields), new Set(['CA']));

describe('geoNamesPlaces', () => {
  it('reads the places of the countries asked for', () => {
    const text = [
      geoNamesLine({ name: 'Montréal', country: 'CA' }),
      geoNamesLine({ name: 'Paris', country: 'FR' }),
      '',
    ].join('\n');
    expect(geoNamesPlaces(text, new Set(['CA']))).toEqual([
      {
        name: 'Montréal',
        asciiName: 'Montreal',
        geoNamesCountry: 'CA',
        admin1: '10',
        location: { latitude: 45.5, longitude: -73.6 },
        population: 1_762_949,
      },
    ]);
  });

  it('stops at a place with a location or population that is not a number', () => {
    expect(placeAt({ name: 'A', country: 'CA', latitude: '91' })).toThrow(
      /^GeoNames, line 1:\n.*\n.*latitude/u,
    );
    expect(placeAt({ name: 'A', country: 'CA', latitude: '' })).toThrow(
      /latitude/u,
    );
    expect(placeAt({ name: 'A', country: 'CA', population: '1e3' })).toThrow(
      /population/u,
    );
    expect(() =>
      geoNamesPlaces('1\tA\tA\t\t45\t-73\tP\tPPL\tCA', new Set(['CA'])),
    ).toThrow(/population/u);
  });
});

describe('nanpCountries', () => {
  it('lists the GeoNames countries of every region and country of the plan', () => {
    const countries = nanpCountries();
    expect(countries.size).toBe(25);
    expect([...countries]).toEqual(
      expect.arrayContaining(['US', 'CA', 'PR', 'MP', 'JM', 'TC']),
    );
  });
});
