// Reads the phone number ranges of libphonenumber (https://github.com/google/libphonenumber,
// resources/metadata): one table of the country codes, and for each country code one table of
// its ranges of numbers. Fields are split by semicolons and padded with spaces, and may stand
// in double quotes. A value the build does not know stops the update.

import { z } from 'zod';

/** A country code, such as 44, and the countries that use it. */
export interface CallingCode {
  readonly countryCode: string;
  /** The ISO 3166-1 alpha-2 codes, the main country first. Empty for a code of no country. */
  readonly countries: readonly string[];
  /** True when a digit such as 0 goes in front of the area code inside the country. */
  readonly hasTrunkPrefix: boolean;
}

/** The numbers that start with the same digits. */
export interface Range {
  /** For each leading digit, the digits it may be: ['2', '0123'] is 20, 21, 22 and 23. */
  readonly digits: readonly string[];
  /** How many digits the longest of the numbers has. */
  readonly length: number;
  /** True for the ranges of ordinary numbers that belong to a place. */
  readonly geographic: boolean;
  /** True for fixed lines, whose places are more exact than those of mobile numbers. */
  readonly fixed: boolean;
  /** How many leading digits are the area code, when the source says it. */
  readonly areaCodeLength?: number;
  /** The digits people write as the first group of the number. */
  readonly firstGroup?: number;
  readonly countries: readonly string[];
  /** The place the numbers belong to, when the source names one. */
  readonly place?: string;
}

const WORLD = '001';
const COUNTRY = z.string().regex(/^(?:[A-Z]{2}|001)$/u);
const COUNTRIES = z
  .string()
  .transform(text => text.split(',').filter(item => item !== ''))
  .pipe(z.array(COUNTRY));

const CALLING_CODE_ROW = z.object({
  'Calling Code': z.string().regex(/^[1-9]\d{0,2}$/u),
  'Main Region': COUNTRY,
  'Extra Regions': COUNTRIES,
  'National Prefix': z.string().regex(/^[\d,]*$/u),
});

const RANGE_ROW = z
  .object({
    Prefix: z.string().regex(/^(?:\d|x|\[[\d-]+\])*$/u),
    Length: z.string().regex(/^\d+(?:[,-]\d+)*$/u),
    Type: z.string().min(1),
    Tariff: z.string().min(1),
    'Area Code Length': z
      .string()
      .regex(/^\d?$/u)
      .optional()
      .transform(text => Number(text ?? '')),
    Format: z.string().optional(),
    Regions: COUNTRIES,
    'Geocode:en': z.string().optional(),
  })
  .readonly();

type RangeRow = Omit<z.infer<typeof RANGE_ROW>, 'Regions'> & {
  readonly Regions: readonly string[];
};

const FIXED = new Set(['FIXED_LINE', 'FIXED_LINE_OR_MOBILE']);
const FIELD = /(?:\s*"((?:[^"]|"")*)"\s*|([^;"]*))(?:;|$)/uy;

function fieldsOf(line: string): readonly (string | undefined)[] {
  const fields: (string | undefined)[] = [];
  let at = 0;
  while (at < line.length) {
    FIELD.lastIndex = at;
    const match = FIELD.exec(line);
    if (match === null) {
      throw new Error(`a quote is not closed in: ${line}`);
    }
    fields.push(match[1]?.replaceAll('""', '"') ?? match[2]?.trim());
    at += match[0].length;
  }
  return fields;
}

function table<Schema extends z.ZodType>(
  text: string,
  schema: Schema,
  source: string,
): readonly z.output<Schema>[] {
  const [first = '', ...lines] = text.split('\n');
  const header = fieldsOf(first);
  return lines
    .filter(line => line.trim() !== '')
    .map((line, index) => {
      const fields = fieldsOf(line);
      const named = header.map((name, at) => [name, fields[at] ?? '']);
      const result = schema.safeParse(Object.fromEntries(named));
      if (!result.success) {
        throw new Error(
          `${source}, row ${String(index + 2)}:\n${z.prettifyError(result.error)}`,
        );
      }
      return result.data;
    });
}

/** The country codes of metadata.csv, in the order of their digits. */
export function callingCodes(text: string): readonly CallingCode[] {
  return table(text, CALLING_CODE_ROW, 'the country codes')
    .map(row => ({
      countryCode: row['Calling Code'],
      countries: [row['Main Region'], ...row['Extra Regions']].filter(
        country => country !== WORLD,
      ),
      hasTrunkPrefix: row['National Prefix'] !== '',
    }))
    .toSorted((left, right) =>
      left.countryCode.localeCompare(right.countryCode),
    );
}

// The digits of '[0-24]' are 0, 1, 2 and 4. x is any digit.
function digitsOf(token: string): string {
  if (token === 'x') {
    return '0123456789';
  }
  return token
    .replaceAll(/[[\]]/gu, '')
    .replaceAll(/(\d)-(\d)/gu, (_, from: string, to: string) =>
      '0123456789'.slice(Number(from), Number(to) + 1),
    );
}

// The format 'fixed_3/3/4' writes the first three digits as a group.
function firstGroupOf(format: string): number | undefined {
  const digits = /_(\d)\//u.exec(format)?.[1];
  return digits === undefined ? undefined : Number(digits);
}

// The lengths '7,8' and '7-9': the longest one.
const longestOf = (lengths: string): number =>
  Math.max(...lengths.split(/[,-]/u).map(Number));

const digitsOfPrefix = (prefix: string): readonly string[] =>
  (prefix.match(/\[[^[\]]*\]|./gu) ?? []).map(digitsOf);

function rangeOf({ Regions, ...row }: RangeRow): Range {
  const areaCodeLength = row['Area Code Length'];
  const firstGroup = firstGroupOf(row.Format ?? '');
  const place = row['Geocode:en'] ?? '';
  const isFixed = FIXED.has(row.Type) && row.Tariff === 'STANDARD_RATE';
  return {
    digits: digitsOfPrefix(row.Prefix),
    length: longestOf(row.Length),
    fixed: isFixed,
    geographic: isFixed || areaCodeLength > 0,
    ...(areaCodeLength > 0 ? { areaCodeLength } : {}),
    ...(firstGroup === undefined ? {} : { firstGroup }),
    countries: Regions.filter(country => country !== WORLD),
    ...(place === '' ? {} : { place }),
  };
}

/** The ranges of one country code, from its ranges.csv. */
export const numberRanges = (
  text: string,
  countryCode: string,
): readonly Range[] =>
  table(text, RANGE_ROW, `the ranges of +${countryCode}`).map(rangeOf);
