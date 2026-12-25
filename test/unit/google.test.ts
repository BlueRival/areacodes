// The same phone numbers through areacodes and through google-libphonenumber, so that areacodes
// reads a number as that library does: the examples it has for each country and type of number,
// each written in every way the library writes it.

import {
  type PhoneNumber,
  PhoneNumberFormat,
  PhoneNumberType,
  PhoneNumberUtil,
} from 'google-libphonenumber';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readPhoneNumber } from '../../src/phone';
import { NUMBER_PLANS } from '../../src/records';

const google = PhoneNumberUtil.getInstance();
const TYPES = [
  PhoneNumberType.FIXED_LINE,
  PhoneNumberType.MOBILE,
  PhoneNumberType.TOLL_FREE,
  PhoneNumberType.PREMIUM_RATE,
  PhoneNumberType.VOIP,
];

// The library gives null for a type of number a country does not have, which its types leave out.
const exampleOf = (
  country: string,
  type: PhoneNumberType,
): PhoneNumber | null => google.getExampleNumberForType(country, type);

interface Written {
  readonly country: string;
  readonly text: string;
}

const EXAMPLES: readonly Written[] = google
  .getSupportedRegions()
  .toSorted((left, right) => left.localeCompare(right))
  .flatMap(country =>
    TYPES.flatMap(type => {
      const number = exampleOf(country, type);
      return number === null
        ? []
        : [
            google.format(number, PhoneNumberFormat.E164),
            google.format(number, PhoneNumberFormat.INTERNATIONAL),
            google.format(number, PhoneNumberFormat.NATIONAL),
            google.formatOutOfCountryCallingNumber(number, 'US'),
            google.getNationalSignificantNumber(number),
          ].map((text, form) => ({
            country: form === 3 ? 'US' : country,
            text,
          }));
    }),
  );

function isValid(country: string, text: string): boolean {
  try {
    return google.isValidNumber(google.parse(text, country));
  } catch {
    return false;
  }
}

const byGoogle = ({ country, text }: Written): string => {
  const number = google.parse(text, country);
  return `+${String(number.getCountryCode())} ${google.getNationalSignificantNumber(number)}`;
};

const byAreacodes = ({ country, text }: Written): string => {
  const { countryCode, digits } = readPhoneNumber(text, country, NUMBER_PLANS);
  return `+${countryCode} ${digits}`;
};

describe('readPhoneNumber', () => {
  it('reads the example numbers of every country as google-libphonenumber does', () => {
    const differences = EXAMPLES.filter(
      written => byAreacodes(written) !== byGoogle(written),
    ).map(
      written => `${written.country} ${written.text}: ${byGoogle(written)}`,
    );
    expect(differences).toEqual([]);
    expect(EXAMPLES.length).toBeGreaterThan(4000);
  });

  it('reads any valid number as google-libphonenumber does', async () => {
    const changed = fc
      .record({
        example: fc.constantFrom(...EXAMPLES),
        digits: fc.stringMatching(/^\d{4}$/u),
      })
      .map(({ example, digits }) => ({
        country: example.country,
        text: example.text.slice(0, -digits.length) + digits,
      }))
      .filter(({ country, text }) => isValid(country, text));
    await fc.assert(
      fc.property(changed, written => {
        expect(byAreacodes(written)).toBe(byGoogle(written));
      }),
      { numRuns: 2000 },
    );
  });
});
