// How a phone number is read, by the rules of the North American Numbering Plan.

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { InvalidInputError } from '../../src/errors';
import { areaCodeOf } from '../../src/phone';

// One digit, from min to 9, as text.
const digit = (min: number): fc.Arbitrary<string> =>
  fc.integer({ min, max: 9 }).map(String);

describe('areaCodeOf', () => {
  it.each([
    ['3035551234', '303'],
    ['303-555-1234', '303'],
    ['(303) 555-1234', '303'],
    ['303.555.1234', '303'],
    ['1 303 555 1234', '303'],
    ['1-303-555-1234', '303'],
    ['+1 (303) 555-1234', '303'],
    ['+13035551234', '303'],
    ['  303 555 1234  ', '303'],
    ['800-555-1234', '800'],
  ])('reads %s as area code %s', (text, expected) => {
    expect(areaCodeOf(text)).toBe(expected);
  });

  it.each([
    ['', 'empty'],
    ['555-1234', 'seven digits'],
    ['30355512345', 'eleven digits that do not start with 1'],
    ['2303035551234', 'thirteen digits'],
    ['103-555-1234', 'an area code that starts with 1'],
    ['003-555-1234', 'an area code that starts with 0'],
    ['303-155-1234', 'an exchange that starts with 1'],
    ['303-055-1234', 'an exchange that starts with 0'],
    ['+44 20 7946 0958', 'a country code other than 1'],
    ['303-555-1234 x12', 'an extension'],
    ['1-800-FLOWERS', 'letters'],
    ['303+555+1234', 'a plus sign that is not first'],
    ['+303 555 1234', 'a plus sign without the country code 1'],
  ])('refuses %s (%s)', text => {
    expect(() => areaCodeOf(text)).toThrow(InvalidInputError);
  });

  it('says in its error which number it could not read', () => {
    expect(() => areaCodeOf('555-1234')).toThrow(
      'Not a phone number of the North American Numbering Plan: "555-1234"',
    );
  });

  it('reads the area code of every valid number, however it is written', async () => {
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
          expect(areaCodeOf(text)).toBe(area);
        },
      ),
    );
  });
});
