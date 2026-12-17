// Reads the area code out of a phone number written in any of the usual ways.

import { InvalidInputError } from './errors';

// Digits, and the characters people write between them. A plus sign only comes first.
const WRITTEN = /^\+?[\d\s().-]+$/u;

// The number itself, by the North American Numbering Plan: the country code 1, then an area
// code and an exchange that each start with 2 to 9, then four digits. The country code may be
// left out, unless a plus sign says that one follows.
const NANP = /^1?([2-9]\d{2})[2-9]\d{6}$/u;
const INTERNATIONAL = /^1([2-9]\d{2})[2-9]\d{6}$/u;

/** The three digits of the area code of a phone number. Throws InvalidInputError. */
export function areaCodeOf(phoneNumber: string): string {
  const text = phoneNumber.trim();
  const digits = WRITTEN.test(text) ? text.replace(/\D/gu, '') : '';
  const pattern = text.startsWith('+') ? INTERNATIONAL : NANP;
  const areaCode = pattern.exec(digits)?.[1];
  if (areaCode === undefined) {
    throw new InvalidInputError(
      `Not a phone number of the North American Numbering Plan: "${phoneNumber}"`,
    );
  }
  return areaCode;
}
