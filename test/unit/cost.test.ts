// What a nearest query costs, counted in distance measurements, so the bound holds on any
// machine. `npm run bench` reports the time on the machine it runs on.

import { describe, expect, it, vi } from 'vitest';
import * as geo from '../../src/geo';
import { AREA_CODES } from '../../src/records';
import { buildIndex, nearest } from '../../src/search';

vi.mock(import('../../src/geo.js'), async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, distanceKm: vi.fn(actual.distanceKm) };
});

describe('nearest', () => {
  it('measures the distance to each record with a location once, and no more', () => {
    const index = buildIndex(AREA_CODES);
    const located = AREA_CODES.filter(record => record.location !== undefined);
    vi.mocked(geo.distanceKm).mockClear();
    nearest(index, { latitude: 40, longitude: -100 }, { limit: 5 });
    expect(geo.distanceKm).toHaveBeenCalledTimes(located.length);
  });
});
