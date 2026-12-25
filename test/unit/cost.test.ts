// What a nearest query costs, counted in distance measurements, so the bound holds on any
// machine. `npm run bench` reports the time on the machine it runs on.

import { describe, expect, it, vi } from 'vitest';
import * as geo from '../../src/geo';
import { RECORDS } from '../../src/records';
import { buildIndex, nearest } from '../../src/search';

vi.mock(import('../../src/geo.js'), async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, chordSquared: vi.fn(actual.chordSquared) };
});

describe('nearest', () => {
  it('with a limit, measures only the places whose latitude is near enough', () => {
    const index = buildIndex(RECORDS, []);
    vi.mocked(geo.chordSquared).mockClear();
    nearest(index, { latitude: 48.86, longitude: 2.35 }, { limit: 5 });
    expect(index.byLatitude.length).toBeGreaterThan(10_000);
    expect(vi.mocked(geo.chordSquared).mock.calls.length).toBeLessThan(
      index.byLatitude.length / 2,
    );
  });
});
