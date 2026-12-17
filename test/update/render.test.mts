import { describe, expect, it } from 'vitest';
import type { AreaCode } from '../../src/types.ts';
import { renderAreaCodes } from '../../update/render.mts';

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

describe('renderAreaCodes', () => {
  it('writes the records as the data module, with the sources and their licenses', () => {
    const text = renderAreaCodes(RECORDS);
    expect(text).toContain("import type { AreaCode } from './types';");
    expect(text).toContain('GeoNames (https://www.geonames.org)');
    expect(text).toContain('CC BY 4.0');
    const [, array] = text.split(
      'export const AREA_CODES: readonly AreaCode[] = ',
    );
    expect(JSON.parse((array ?? '').replace(/;\n$/u, ''))).toEqual(RECORDS);
  });
});
