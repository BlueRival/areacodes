// The package as a user calls it, on the dataset it ships with.

import { describe, expect, it } from 'vitest';
import {
  all,
  find,
  get,
  InvalidInputError,
  lookup,
  nearest,
} from '../../src/index';

describe('the package', () => {
  it('returns the whole dataset, one record per area code', async () => {
    const records = await all();
    const unique = new Set(records.map(record => record.areaCode));
    expect(records.length).toBeGreaterThan(300);
    expect(unique.size).toBe(records.length);
  });

  it('gets a record by its area code', async () => {
    expect(await get('303')).toMatchObject({
      areaCode: '303',
      type: 'geographic',
      country: 'US',
      region: 'CO',
    });
    expect(await get('000')).toBeUndefined();
  });

  it('looks up the area code of a phone number', async () => {
    expect((await lookup('+1 (303) 555-1234'))?.region).toBe('CO');
    expect((await lookup('800-555-1234'))?.type).toBe('toll-free');
  });

  it('gives no record for a valid number whose area code is not in service', async () => {
    expect(await lookup('999-555-1234')).toBeUndefined();
  });

  it('rejects a number it cannot read', async () => {
    await expect(lookup('555-1234')).rejects.toThrow(InvalidInputError);
  });

  it('finds area codes by what they serve', async () => {
    const colorado = await find({ region: 'CO' });
    expect(colorado.map(record => record.areaCode)).toContain('303');
    expect(colorado.every(record => record.region === 'CO')).toBe(true);
  });

  it('sorts area codes by distance from a point', async () => {
    const denver = { latitude: 39.7392, longitude: -104.9903 };
    const found = await nearest(denver, { limit: 3 });
    expect(found).toHaveLength(3);
    expect(found[0]?.areaCode.region).toBe('CO');
  });

  it('rejects a point that is not on the earth', async () => {
    await expect(nearest({ latitude: 100, longitude: 0 })).rejects.toThrow(
      InvalidInputError,
    );
  });

  it('hands out records that cannot be changed', async () => {
    const record = await get('303');
    expect(Object.isFrozen(record)).toBe(true);
  });

  it('answers a nearest query in microseconds', async () => {
    const point = { latitude: 40, longitude: -100 };
    const rounds = 2000;
    const start = performance.now();
    for (let round = 0; round < rounds; round += 1) {
      await nearest(point, { limit: 5 });
    }
    const microseconds = ((performance.now() - start) * 1000) / rounds;
    // Measured near 50 on a laptop. The bar is set high enough that a busy machine passes.
    expect(microseconds).toBeLessThan(500);
  });
});
