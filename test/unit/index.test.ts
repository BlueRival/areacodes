// The package as a user calls it, on the dataset it ships with.

import { describe, expect, it } from 'vitest';
import {
  all,
  type AreaCode,
  find,
  get,
  InvalidInputError,
  lookup,
  nearest,
} from '../../src/index';

// '+44 20 GB London', or '+65 SG' for a country.
const named = (records: readonly AreaCode[]): readonly string[] =>
  records.map(({ countryCode, areaCode, country, city }) =>
    [`+${countryCode}`, areaCode, country, city]
      .filter(part => part !== undefined)
      .join(' '),
  );

describe('all and get', () => {
  it('returns the whole dataset, one record per area code and country', async () => {
    const records = await all();
    const unique = new Set(
      records.map(({ countryCode, areaCode, country }) =>
        JSON.stringify([countryCode, areaCode, country]),
      ),
    );
    expect(records.length).toBeGreaterThan(15_000);
    expect(unique.size).toBe(records.length);
  });

  it('has one record of the type country for each country', async () => {
    const countries = await find({ type: 'country' });
    const names = new Set(countries.map(record => record.country));
    expect(names.size).toBe(countries.length);
    expect(countries.length).toBeGreaterThan(240);
    expect(countries.every(record => record.areaCode === undefined)).toBe(true);
    const everyone = await all();
    expect(
      everyone.every(
        ({ country }) => country === undefined || names.has(country),
      ),
    ).toBe(true);
  });

  it('are find with other words', async () => {
    expect(await all()).toEqual(await find({}));
    expect(await get('20')).toEqual(await find({ areaCode: '20' }));
    expect(await get('20', { country: 'GB' })).toEqual(
      await find({ areaCode: '20', country: 'GB' }),
    );
    expect(named(await find({ areaCode: '20', country: 'GB' }))).toEqual([
      '+44 20 GB London',
    ]);
  });

  it('gets the records of an area code', async () => {
    expect(await get('303', { countryCode: '1' })).toMatchObject([
      { areaCode: '303', type: 'geographic', country: 'US', region: 'CO' },
    ]);
    expect(named(await get('20'))).toContain('+44 20 GB London');
    expect(named(await get('20'))).toContain('+31 20 NL Amsterdam');
    expect(await get('99999')).toEqual([]);
  });
});

// The United States and these territories each have an ISO 3166-1 code.
describe('a territory of the United States', () => {
  it.each([
    ['AS', ['684']],
    ['GU', ['671']],
    ['MP', ['670']],
    ['PR', ['787', '939']],
    ['VI', ['340']],
  ])(
    '%s has its area codes, by its own code and by that of the United States',
    async (territory, expected) => {
      const codes = await find({ country: territory, type: 'geographic' });
      expect(codes.map(record => record.areaCode)).toEqual(expected);
      expect(await find({ country: 'US', region: territory })).toEqual(codes);
    },
  );

  it('has its largest city, which the source lists by district', async () => {
    const [record] = await find({ areaCode: '787', country: 'PR' });
    expect(record?.city).toBe('San Juan');
  });

  it('is not in nearest as a whole, because its area codes are', async () => {
    const near = await nearest(
      { latitude: 18.4, longitude: -66.1 },
      { limit: 3 },
    );
    expect(near.map(item => item.areaCode.areaCode)).toEqual([
      '787',
      '939',
      '340',
    ]);
  });

  it('leaves California out of Canada, which has the same letters', async () => {
    const canada = await find({ country: 'CA' });
    expect(canada.every(record => record.country === 'CA')).toBe(true);
  });
});

describe('lookup', () => {
  it.each([
    ['(303) 555-0100', 'US', ['+1 303 US Denver']],
    ['1-800-FLOWERS', 'US', ['+1 800']],
    ['011 44 20 7946 0018', 'US', ['+44 20 GB London']],
    ['020 7946 0018', 'GB', ['+44 20 GB London']],
    ['016977 2345', 'GB', ['+44 16977 GB Brampton']],
    ['+44 1481 712345', undefined, ['+44 1481 GG Saint Peter Port']],
    ['033203 12345', 'DE', ['+49 33203 DE Kleinmachnow']],
    ['+49 151 23456789', undefined, ['+49 DE']],
    ['+39 06 1234 5678', undefined, ['+39 06 IT Rome']],
    ['+39 06 698 12345', undefined, ['+39 06 VA Vatican City']],
    ['06 1 234 5678', 'HU', ['+36 1 HU Budapest']],
    ['8 (495) 123-45-67', 'RU', ['+7 495 RU Moscow']],
    ['+7 727 123 4567', undefined, ['+7 727 KZ Almaty']],
    ['+54 9 11 2345 6789', undefined, ['+54 11 AR Buenos Aires']],
    ['011 15 2345 6789', 'AR', ['+54 11 AR Buenos Aires']],
    ['+65 6123 4567', undefined, ['+65 SG']],
    ['+47 406 12 345', undefined, ['+47 NO', '+47 SJ']],
    ['+800 1234 5678', undefined, ['+800']],
  ])('reads %s, dialed in %s', async (phoneNumber, country, expected) => {
    const options = country === undefined ? {} : { country };
    expect(named(await lookup(phoneNumber, options))).toEqual(expected);
  });

  it('gives an empty list for a number of +1 whose area code is not in service', async () => {
    expect(await lookup('+1 200 555 0100')).toEqual([]);
  });

  it('rejects a number it cannot read, and one that does not say its country', async () => {
    await expect(lookup('hello')).rejects.toThrow(InvalidInputError);
    await expect(lookup('303 555 0100')).rejects.toMatchObject({
      name: 'InvalidInputError',
      message:
        '"303 555 0100" does not say its country: start it with + and the country code, or give the option country',
    });
  });
});

describe('find and nearest', () => {
  it('finds area codes by what they serve', async () => {
    const colorado = await find({ country: 'US', region: 'CO' });
    expect(colorado.map(record => record.areaCode)).toContain('303');
    expect(named(await find({ country: 'JP', city: 'osaka' }))).toEqual([
      '+81 6 JP Osaka',
    ]);
  });

  it('sorts area codes by distance from a point, anywhere', async () => {
    const [denver] = await nearest(
      { latitude: 39.7392, longitude: -104.9903 },
      { limit: 1 },
    );
    expect(denver?.areaCode.region).toBe('CO');
    const [singapore] = await nearest(
      { latitude: 1.35, longitude: 103.8 },
      { limit: 1 },
    );
    expect(singapore?.areaCode).toMatchObject({
      type: 'country',
      country: 'SG',
    });
  });

  it('rejects a point that is not on the earth', async () => {
    await expect(nearest({ latitude: 100, longitude: 0 })).rejects.toThrow(
      InvalidInputError,
    );
  });

  it('hands out records and lists that cannot be changed', async () => {
    const records = await lookup('+44 20 7946 0018');
    expect(Object.isFrozen(records)).toBe(true);
    expect(records.every(record => Object.isFrozen(record))).toBe(true);
  });
});
