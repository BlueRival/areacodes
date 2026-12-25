import { describe, expect, it } from 'vitest';
import type { AreaCode } from '../../src/types.ts';
import { compareAreaCodes } from '../../update/compare.mts';

const record = (areaCode: string, city = 'Denver'): AreaCode => ({
  countryCode: '1',
  areaCode,
  type: 'geographic',
  country: 'US',
  region: 'CO',
  regionName: 'Colorado',
  city,
  location: { latitude: 39.7, longitude: -105 },
  overlays: [],
});

const TEN = [
  '301',
  '302',
  '303',
  '304',
  '305',
  '306',
  '307',
  '308',
  '309',
  '310',
];
const BEFORE = TEN.map(code => record(code));

describe('compareAreaCodes', () => {
  it('finds the codes added, removed and changed', () => {
    const after = [
      ...BEFORE.slice(1, 9),
      record('310', 'Boulder'),
      record('311'),
    ];
    const comparison = compareAreaCodes(BEFORE, after, 0.1);
    expect(comparison).toMatchObject({
      added: ['+1 311 US'],
      removed: ['+1 301 US'],
      changed: ['+1 310 US'],
      safe: false,
    });
  });

  it('calls an update safe when it removes nothing and changes at most the share', () => {
    const changeOne = [record('301', 'Boulder'), ...BEFORE.slice(1)];
    const changeTwo = [
      record('301', 'Boulder'),
      record('302', 'Boulder'),
      ...BEFORE.slice(2),
    ];
    expect(compareAreaCodes(BEFORE, changeOne, 0.1).safe).toBe(true);
    expect(compareAreaCodes(BEFORE, changeTwo, 0.1).safe).toBe(false);
    expect(compareAreaCodes(BEFORE, [...BEFORE, record('311')], 0).safe).toBe(
      true,
    );
  });

  it('writes a summary that says why an update opens as a draft', () => {
    const after = [...BEFORE.slice(2, 9), record('310', 'Boulder')];
    const { summary } = compareAreaCodes(BEFORE, after, 0);
    expect(summary).toContain('Removed (2): +1 301 US, +1 302 US');
    expect(summary).toContain('Changed (1): +1 310 US');
    expect(summary).toContain(
      'This update opens as a draft, to be checked closely: it removes area codes, and it changes 10% of the records, over the 0% a safe update may change.',
    );
  });

  it('writes a summary of a safe update, with the number of codes that have no location', () => {
    const { location: _, ...nowhere } = record('311');
    const { summary } = compareAreaCodes(BEFORE, [...BEFORE, nowhere], 0.1);
    expect(summary).toBe(
      [
        'Added (1): +1 311 US',
        'Removed (0): none',
        'Changed (0): none',
        'Geographic codes with no location: 1',
        '',
        'This update is safe: it removes no area code and changes 0% of the records. It is released once every check passes.',
      ].join('\n'),
    );
  });

  it('names a country by its country code, and at most 200 records', () => {
    const country: AreaCode = {
      countryCode: '47',
      type: 'country',
      country: 'NO',
      overlays: [],
    };
    expect(compareAreaCodes([], [country], 0).added).toEqual(['+47 NO']);
    const many = Array.from({ length: 203 }, (_, index) =>
      record(String(200 + index)),
    );
    const { summary } = compareAreaCodes([], many, 0);
    expect(summary).toContain('Added (203): +1 200 US');
    expect(summary).toContain('+1 399 US, and 3 more\n');
  });
});
