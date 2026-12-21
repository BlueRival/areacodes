import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { type Row, toAreaCode } from '../../src/rows.ts';
import type { AreaCode, AreaCodeType } from '../../src/types.ts';
import { renderAreaCodes, toRow } from '../../update/render.mts';

const RECORDS: readonly AreaCode[] = [
  {
    areaCode: '303',
    type: 'geographic',
    country: 'US',
    region: 'CO',
    regionName: 'Colorado',
    city: 'Denver',
    location: { latitude: 39.7, longitude: -105 },
    overlays: ['720'],
  },
  { areaCode: '800', type: 'toll-free', overlays: [] },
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

const record: fc.Arbitrary<AreaCode> = fc.record(
  {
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
  { requiredKeys: ['areaCode', 'type', 'overlays'], noNullPrototype: true },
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
