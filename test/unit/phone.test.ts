// How a phone number is read. google.test.ts compares the same reading with google-libphonenumber
// for every country.

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { InvalidInputError } from '../../src/errors';
import { readPhoneNumber } from '../../src/phone';
import { NUMBER_PLANS } from '../../src/records';

// One digit, from min to 9, as text.
const digit = (min: number): fc.Arbitrary<string> =>
  fc.integer({ min, max: 9 }).map(String);

const read = (text: string, country?: string): string => {
  const { countryCode, digits } = readPhoneNumber(text, country, NUMBER_PLANS);
  return `${countryCode} ${digits}`;
};

describe('readPhoneNumber', () => {
  it.each([
    ['3035550100', 'US', '1 3035550100'],
    ['  (303) 555-0100  ', 'US', '1 3035550100'],
    ['1.303.555.0100', 'US', '1 3035550100'],
    ['+1 303 555 0100', undefined, '1 3035550100'],
    ['+1 303 555 0100', 'GB', '1 3035550100'],
    ['303-555-0100 x12', 'US', '1 3035550100'],
    ['303-555-0100x12', 'US', '1 3035550100'],
    ['303-555-0100, ext. 12', 'US', '1 3035550100'],
    ['303-555-0100 - extension: 12', 'US', '1 3035550100'],
    ['303-555-0100 #12', 'US', '1 3035550100'],
    ['303-555-0100,,12#', 'US', '1 3035550100'],
    ['303-555-0100 ext. 12', 'US', '1 3035550100'],
    ['tel:+1-303-555-0100;ext=12', undefined, '1 3035550100'],
    ['1-800-FLOWERS', 'US', '1 8003569377'],
    ['+44 (0)20 7946 0018', undefined, '44 2079460018'],
    ['44 20 7946 0018', 'GB', '44 2079460018'],
    ['00 1 303 555 0100', 'GB', '1 3035550100'],
    ['\uFF0B\uFF14\uFF14 20 7946 0018', undefined, '44 2079460018'],
    ['\u0660\u0662 2794 6001', 'EG', '20 227946001'],
    ['06 698 12345', 'VA', '39 0669812345'],
    ['0 15 11 96123 4567', 'BR', '55 11961234567'],
  ])('reads %s, dialed in %s, as %s', (text, country, expected) => {
    expect(read(text, country)).toBe(expected);
  });

  it.each([
    ['', 'empty'],
    ['hello', 'letters'],
    ['555-1234', 'too short'],
    ['1 303 555', 'too short after the 1'],
    ['303 555 0100 0100 0100', 'too long'],
    ['303+555+0100', 'a plus sign that is not first'],
    ['+999 555 0100', 'a country code that no country has'],
    ['+44 20', 'a country code and too few digits'],
    ['303-555-010O', 'one letter'],
    ['303:555:0100', 'a mark that phone numbers do not have'],
    [`303 555 0100${' '.repeat(250)}`, 'far too long'],
  ])('refuses %s (%s)', text => {
    expect(() => read(text, 'US')).toThrow(InvalidInputError);
  });

  it('says in its error what was wrong', () => {
    expect(() => read('555-1234', 'US')).toThrow(
      'Not a phone number: "555-1234"',
    );
    expect(() => read('303 555 0100')).toThrow(
      '"303 555 0100" does not say its country',
    );
    expect(() => read('303 555 0100', 'us')).toThrow(
      'Not the ISO 3166-1 alpha-2 code of a country with phone numbers: "us"',
    );
  });

  it('reads every number of +1, however it is written', async () => {
    const number = fc.tuple(
      fc.tuple(digit(2), digit(0), digit(0)).map(parts => parts.join('')),
      fc.tuple(digit(2), digit(0), digit(0)).map(parts => parts.join('')),
      fc
        .array(digit(0), { minLength: 4, maxLength: 4 })
        .map(parts => parts.join('')),
    );
    const prefix = fc.constantFrom('', '1', '1 ', '+1', '+1 ', '1-');
    const separator = fc.constantFrom('', ' ', '-', '.');
    await fc.assert(
      fc.property(
        number,
        prefix,
        separator,
        fc.boolean(),
        ([area, exchange, line], before, between, parentheses) => {
          const shown = parentheses ? `(${area})` : area;
          const text = `${before}${shown}${between}${exchange}${between}${line}`;
          expect(read(text, 'US')).toBe(`1 ${area}${exchange}${line}`);
        },
      ),
    );
  });
});
