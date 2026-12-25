// Reads how the numbers of each country are written and dialed from the file of libphonenumber
// that holds it, resources/PhoneNumberMetadata.xml. Only the few parts of the file that the
// library needs are read; a part in a form that is not known stops the update.

import { z } from 'zod';
import { firstOrder } from './group.mts';

/** How the numbers of a country, or of a country code of no country, are written and dialed. */
export interface NumberPlan {
  /** The ISO 3166-1 alpha-2 code. Left out for a country code of no country. */
  readonly country?: string;
  readonly countryCode: string;
  /** A regular expression for what is dialed before the country code of another country. */
  readonly internationalPrefix?: string;
  /** A regular expression for what is dialed before a number inside the country. */
  readonly nationalPrefix?: string;
  /** What the national prefix is replaced with, where it is more than left out. */
  readonly nationalPrefixTransform?: string;
  /** A regular expression that the whole of each number matches, with no prefix. */
  readonly pattern: string;
  /** How many digits a number has, with no prefix. */
  readonly lengths: readonly number[];
}

const REGEX = z.string().transform((text, context) => {
  const pattern = text.replaceAll(/\s+/gu, '');
  try {
    return new RegExp(pattern, 'u').source;
  } catch {
    context.addIssue(`not a regular expression: ${pattern}`);
    return z.NEVER;
  }
});

const TERRITORY = z
  .object({
    id: z.string().regex(/^(?:[A-Z]{2}|001)$/u),
    countryCode: z.string().regex(/^[1-9]\d{0,2}$/u),
    mainCountryForCode: z.literal('true').optional(),
    internationalPrefix: REGEX.optional(),
    nationalPrefix: REGEX.optional(),
    nationalPrefixForParsing: REGEX.optional(),
    nationalPrefixTransformRule: z
      .string()
      .regex(/^[\d$]+$/u)
      .optional(),
    pattern: REGEX,
    lengths: z
      .array(z.string().regex(/^(?:\d+|\[\d+-\d+\])$/u))
      .min(1)
      .readonly(),
  })
  .readonly();

const attributesOf = (tag: string): Readonly<Record<string, string>> =>
  Object.fromEntries(
    [...tag.matchAll(/\b(\w+)="([^"]*)"/gu)].map(
      ([, name = '', value = '']) => [name, value],
    ),
  );

// '9,10' is 9 and 10 digits, and '[7-9]' is 7, 8 and 9.
function lengthsOf(texts: readonly string[]): readonly number[] {
  const all = texts.flatMap(text => {
    const ends = text.replaceAll(/[[\]]/gu, '').split('-').map(Number);
    const low = Math.min(...ends);
    return Array.from(
      { length: Math.max(...ends) - low + 1 },
      (_, index) => low + index,
    );
  });
  return [...new Set(all)].toSorted((left, right) => left - right);
}

const withoutAbsent = <Value,>(
  entries: readonly (readonly [string, Value | undefined])[],
): Readonly<Record<string, Value>> =>
  Object.fromEntries(
    entries.flatMap(([name, value]) =>
      value === undefined ? [] : [[name, value]],
    ),
  );

function planOf(tag: string, body: string): z.infer<typeof TERRITORY> {
  const result = TERRITORY.safeParse({
    ...attributesOf(tag),
    pattern: /<generalDesc>\s*<nationalNumberPattern>([^<]*)</u.exec(body)?.[1],
    lengths: [...body.matchAll(/<possibleLengths national="([^"]*)"/gu)]
      .flatMap(([, list = '']) => list.split(/,(?![^[\]]*\])/u))
      .filter(length => length !== '-1'),
  });
  if (!result.success) {
    throw new Error(
      `the number plan of ${tag.trim()}:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

type Territory = z.infer<typeof TERRITORY>;

const toNumberPlan = (plan: Territory): NumberPlan => ({
  countryCode: plan.countryCode,
  pattern: plan.pattern,
  lengths: lengthsOf(plan.lengths),
  ...withoutAbsent([
    ['country', plan.id === '001' ? undefined : plan.id],
    ['internationalPrefix', plan.internationalPrefix],
    ['nationalPrefix', plan.nationalPrefixForParsing ?? plan.nationalPrefix],
    ['nationalPrefixTransform', plan.nationalPrefixTransformRule],
  ]),
});

const isMain = (plan: Territory): number =>
  Number(plan.mainCountryForCode === 'true');

// What stands behind each start of a comment is kept from the end of the comment on.
const withoutComments = (xml: string): string =>
  xml
    .split('<!--')
    .map((part, index) =>
      index === 0 ? part : part.split('-->').slice(1).join(''),
    )
    .join('');

/**
 * The number plan of every country and country code of no country, by country code, the main
 * country of a code before the others.
 */
export function numberPlans(xml: string): readonly NumberPlan[] {
  const text = withoutComments(xml);
  const plans = [
    ...text.matchAll(/<territory\s([^>]*)>([\s\S]*?)<\/territory>/gu),
  ].map(([, tag = '', body = '']) => planOf(tag, body));
  if (plans.length === 0) {
    throw new Error('the number plans: the file has no territory');
  }
  return plans
    .toSorted((left, right) =>
      firstOrder(
        left.countryCode.localeCompare(right.countryCode),
        isMain(right) - isMain(left),
        left.id.localeCompare(right.id),
      ),
    )
    .map(toNumberPlan);
}
