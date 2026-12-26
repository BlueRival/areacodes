// Reads a phone number written in any of the usual ways into its country code and the rest of its
// digits, by the rules of the country it is written for. The rules, and the order in which they
// are tried, are those of libphonenumber (https://github.com/google/libphonenumber).

import { InvalidInputError } from './errors';

/** How the numbers of a country are written: a row of the data module (update/plans.mts). */
export type PlanRow = readonly [
  countryCode: string,
  country: string | null,
  lengths: readonly number[],
  pattern: string,
  internationalPrefix: string | null,
  nationalPrefix: string | null,
  nationalPrefixTransform: string | null,
];

/**
 * The prefixes, split by spaces, whose numbers belong to an area code, or to none of them when it
 * is null, in the countries, split by spaces.
 */
export type RouteRow = readonly [
  countryCode: string,
  areaCode: string | null,
  countries: string,
  prefixes: string,
];

interface Plan {
  readonly countryCode: string;
  readonly lengths: ReadonlySet<number>;
  readonly longest: number;
  readonly pattern: Readonly<RegExp>;
  readonly internationalPrefix?: Readonly<RegExp>;
  readonly nationalPrefix?: Readonly<RegExp>;
  readonly nationalPrefixTransform?: string;
}

/** The plans by their country, and by their country code: there the plan of its main country. */
export interface Plans {
  readonly byCountry: ReadonlyMap<string, Plan>;
  readonly byCode: ReadonlyMap<string, Plan>;
}

/** A phone number: its country code, and its digits with no prefix, such as 20 7946 0018. */
export interface PhoneNumber {
  readonly countryCode: string;
  readonly digits: string;
}

const LONGEST_COUNTRY_CODE = 3;
const ZERO = 0x30;
const NINE = 0x39;

// No phone number is written with more characters than this. libphonenumber has the same limit.
const LONGEST_TEXT = 250;

// The number itself: digits and the marks people write between them, and a plus sign.
const WRITTEN = /^[\d\s()[\]./~*+\p{Pd}]+$/u;
// The same in the form nearly every number has, which is read without the steps for the others.
const USUAL = /^\+?[\d ().-]+$/;
const PLAIN = /^[\x20-\x7E]*$/u;
const SCHEME = /^tel:/iu;
const EXTENSION =
  /(?:,?\s?(?:;ext=|\bext(?:ensio)?n?\b|(?<=[\d\s])x|#)|,{1,3})[.:\s]*\d{1,9}#?$/iu;
const LETTERS = /[a-z]/giu;
// Fewer letters are not a word on the keys of a phone, but a mistake.
const SHORTEST_WORD = 3;
const KEYS = '22233344455566677778889999';
const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/gu;

function expression(source: string | null): RegExp | undefined {
  return source === null ? undefined : new RegExp(`^(?:${source})`, 'u');
}

function toPlan(row: PlanRow): Plan {
  const [countryCode, , lengths, pattern, ...prefixes] = row;
  const [abroad, national, transform] = prefixes;
  const internationalPrefix = expression(abroad);
  const nationalPrefix = expression(national);
  return {
    countryCode,
    lengths: new Set(lengths),
    longest: Math.max(...lengths),
    pattern: new RegExp(`^(?:${pattern})$`, 'u'),
    ...(internationalPrefix === undefined ? {} : { internationalPrefix }),
    ...(nationalPrefix === undefined ? {} : { nationalPrefix }),
    ...(transform === null ? {} : { nationalPrefixTransform: transform }),
  };
}

/** The plans of the rows, in which the main country of a country code comes first. */
export function toPlans(rows: readonly PlanRow[]): Plans {
  const plans = rows.map(row => ({ country: row[1], plan: toPlan(row) }));
  return {
    byCountry: new Map(
      plans.flatMap(({ country, plan }) =>
        country === null ? [] : [[country, plan]],
      ),
    ),
    byCode: new Map(
      plans.toReversed().map(({ plan }) => [plan.countryCode, plan]),
    ),
  };
}

const keyOf = (letter: string): string =>
  KEYS.charAt(letter.toLowerCase().charCodeAt(0) - 'a'.charCodeAt(0));

// Full width digits, Arabic digits and a word on the keys become plain digits.
function plainText(text: string): string {
  const plain = PLAIN.test(text)
    ? text
    : text
        .normalize('NFKC')
        .replace(ARABIC_DIGITS, digit => String(digit.charCodeAt(0) % 16));
  const number = plain.trim().replace(SCHEME, '').replace(EXTENSION, '');
  const letters = number.match(LETTERS)?.length ?? 0;
  return letters < SHORTEST_WORD ? number : number.replaceAll(LETTERS, keyOf);
}

// What is left of the digits after the national prefix, when they start with one.
function afterNationalPrefix(
  { nationalPrefix, nationalPrefixTransform }: Plan,
  digits: string,
): string | undefined {
  const match = nationalPrefix?.exec(digits) ?? undefined;
  if (nationalPrefix === undefined || match === undefined) {
    return undefined;
  }
  return nationalPrefixTransform !== undefined && match.at(-1) !== undefined
    ? digits.replace(nationalPrefix, nationalPrefixTransform)
    : digits.slice(match[0].length);
}

// The digits without what is dialed before them inside the country, when that leaves a number.
function withoutNationalPrefix(plan: Plan, digits: string): string {
  const { pattern, lengths } = plan;
  const rest = afterNationalPrefix(plan, digits);
  if (rest === undefined || (pattern.test(digits) && !pattern.test(rest))) {
    return digits;
  }
  return lengths.has(rest.length) ? rest : digits;
}

// The digits after the country code of the plan, when the number is written with it but with no
// plus sign.
function withoutCountryCode(plan: Plan, digits: string): string {
  if (!digits.startsWith(plan.countryCode)) {
    return digits;
  }
  const rest = withoutNationalPrefix(
    plan,
    digits.slice(plan.countryCode.length),
  );
  const isWritten =
    (!plan.pattern.test(digits) && plan.pattern.test(rest)) ||
    digits.length > plan.longest;
  return isWritten ? rest : digits;
}

function international(
  digits: string,
  { byCode }: Plans,
): PhoneNumber | undefined {
  for (let size = 1; size <= LONGEST_COUNTRY_CODE; size += 1) {
    const plan = byCode.get(digits.slice(0, size));
    if (plan !== undefined) {
      return numberIn(plan, digits.slice(size));
    }
  }
  return undefined;
}

function numberIn(plan: Plan, written: string): PhoneNumber | undefined {
  const digits = withoutNationalPrefix(plan, written);
  return plan.lengths.has(digits.length)
    ? { countryCode: plan.countryCode, digits }
    : undefined;
}

// The number as it is dialed in the country: to another country, or inside it.
function dialedIn(
  plan: Plan,
  digits: string,
  plans: Plans,
): PhoneNumber | undefined {
  const prefix = plan.internationalPrefix?.exec(digits)?.[0];
  const abroad =
    prefix === undefined
      ? undefined
      : international(digits.slice(prefix.length), plans);
  return abroad ?? numberIn(plan, withoutCountryCode(plan, digits));
}

// The text without its extension, or nothing when it is not written like a phone number.
function writtenNumber(phoneNumber: string): string {
  if (phoneNumber.length > LONGEST_TEXT) {
    return '';
  }
  if (USUAL.test(phoneNumber)) {
    return phoneNumber;
  }
  const text = plainText(phoneNumber);
  const isPlusFirst = text.lastIndexOf('+') <= text.search(/\d/u);
  return isPlusFirst && WRITTEN.test(text) ? text : '';
}

// Reads one character code after the other, which takes half the time of a regular expression.
function digitsIn(text: string): string {
  let digits = '';
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at);
    if (code >= ZERO && code <= NINE) {
      digits += text.charAt(at);
    }
  }
  return digits;
}

function planOf(
  phoneNumber: string,
  country: string | undefined,
  { byCountry }: Plans,
): Plan {
  if (country === undefined) {
    throw new InvalidInputError(
      `"${phoneNumber}" has no country. Start it with + and the country code, or pass the country, for example { country: 'US' }`,
    );
  }
  const plan = byCountry.get(country);
  if (plan === undefined) {
    throw new InvalidInputError(
      `"${country}" is not a country code that areacodes knows. Pass two capital letters, such as 'US', or 'GB' for the United Kingdom`,
    );
  }
  return plan;
}

/**
 * The phone number in the text. A number with no plus sign is read as it is dialed in the
 * country. Throws InvalidInputError when the text is not a phone number, or does not say its
 * country.
 */
export function readPhoneNumber(
  phoneNumber: string,
  country: string | undefined,
  plans: Plans,
): PhoneNumber {
  const text = writtenNumber(phoneNumber);
  const digits = digitsIn(text);
  const number =
    digits === ''
      ? undefined
      : text.includes('+')
        ? international(digits, plans)
        : dialedIn(planOf(phoneNumber, country, plans), digits, plans);
  if (number === undefined) {
    throw new InvalidInputError(`Not a phone number: "${phoneNumber}"`);
  }
  return number;
}
