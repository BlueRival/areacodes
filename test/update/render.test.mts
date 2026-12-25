import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { type Row, toAreaCode } from '../../src/rows.ts';
import type { AreaCode, AreaCodeType } from '../../src/types.ts';
import { renderAreaCodes, renderWorld, toRow } from '../../update/render.mts';

const RECORDS: readonly AreaCode[] = [
  {
    countryCode: '1',
    areaCode: '303',
    type: 'geographic',
    country: 'US',
    region: 'CO',
    regionName: 'Colorado',
    city: 'Denver',
    location: { latitude: 39.7, longitude: -105 },
    overlays: ['720'],
  },
  { countryCode: '1', areaCode: '800', type: 'toll-free', overlays: [] },
];

const TYPES: readonly AreaCodeType[] = [
  'geographic',
  'non-geographic',
  'toll-free',
];
const field = z.string().nullable();
const RowSchema = z.tuple([
  z.string(),
  z.enum(['geographic', 'non-geographic', 'toll-free']),
  field,
  field,
  field,
  field,
  z.tuple([z.number(), z.number()]).nullable(),
  z.array(z.string()),
]);

const MARKER = 'export const ROWS: readonly Row[] = ';

// The rows in the text of the data module.
function rowsIn(text: string): readonly Row[] {
  const [, array] = text.split(MARKER);
  return z
    .array(RowSchema)
    .parse(JSON.parse((array ?? '').replace(/;\n$/u, '')));
}

describe('renderAreaCodes', () => {
  it('writes the records as the data module, with the sources and their licenses', () => {
    const text = renderAreaCodes(RECORDS);
    expect(text).toContain("import type { Row } from './rows';");
    expect(text).toContain('GeoNames (https://www.geonames.org)');
    expect(text).toContain('CC BY 4.0');
    expect(rowsIn(text).map(toAreaCode)).toEqual(RECORDS);
  });

  it('refuses a record with no area code', () => {
    const country: AreaCode = {
      countryCode: '1',
      type: 'country',
      country: 'US',
      overlays: [],
    };
    expect(() => toRow(country)).toThrow(
      'src/data.ts holds area codes only, not +1',
    );
  });

  it('writes one row per line, so the package stays small', () => {
    const text = renderAreaCodes(RECORDS);
    expect(text).toContain(
      '\n["303","geographic","US","CO","Colorado","Denver",[39.7,-105],["720"]],\n',
    );
    expect(text).toContain(
      '\n["800","toll-free",null,null,null,null,null,[]]\n',
    );
    expect(text).toContain(`// prettier-ignore\n${MARKER}`);
  });
});

describe('renderWorld', () => {
  it('writes the rows of the world one per line, with the sources and their licenses', () => {
    const text = renderWorld({
      countries: [
        [
          '49',
          'DE',
          null,
          [['BE', 'Berlin', [['30', 'Berlin', 52.52, 13.41]]]],
        ],
      ],
      services: [['800', 'toll-free']],
      routes: [['39', '06', 'VA', '06698']],
      plans: [['49', 'DE', [10, 11], '[1-9]\\d+', '00', '0', null]],
    });
    expect(text).toContain(
      '\n["49","DE",null,[["BE","Berlin",[["30","Berlin",52.52,13.41]]]]]\n];\n',
    );
    expect(text).toContain('SERVICES: readonly ServiceRow[] = [\n["800"');
    expect(text).toContain('ROUTES: readonly RouteRow[] = [\n["39","06"');
    expect(text).toContain(
      'PLANS: readonly PlanRow[] = [\n["49","DE",[10,11],"[1-9]\\\\d+","00","0",null]',
    );
    expect(text).toContain('Apache License 2.0');
    expect(text).toContain('CC BY 4.0');
  });
});

const record: fc.Arbitrary<AreaCode> = fc.record(
  {
    countryCode: fc.constant('1'),
    areaCode: fc.stringMatching(/^[2-9]\d\d$/u),
    type: fc.constantFrom(...TYPES),
    country: fc.string(),
    region: fc.string(),
    regionName: fc.string(),
    city: fc.string(),
    location: fc.record(
      {
        latitude: fc.double({ min: -90, max: 90, noNaN: true }),
        longitude: fc.double({ min: -180, max: 180, noNaN: true }),
      },
      { noNullPrototype: true },
    ),
    overlays: fc.array(fc.stringMatching(/^[2-9]\d\d$/u)),
  },
  {
    requiredKeys: ['countryCode', 'areaCode', 'type', 'overlays'],
    noNullPrototype: true,
  },
);

describe('toRow', () => {
  it('gives back the same record through toAreaCode, whatever fields it has', async () => {
    await fc.assert(
      fc.property(record, areaCode => {
        expect(toAreaCode(toRow(areaCode))).toStrictEqual(areaCode);
      }),
    );
  });
});
