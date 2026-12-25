// Compares the records an update built with those it replaces, and decides whether the update
// is safe: it is when it removes no area code and changes at most a set share of the records.
// A removed code breaks the callers that look it up, and a large change most likely means a
// source changed its form, so both open as a draft, to be checked closely.

import { isDeepStrictEqual } from 'node:util';
import type { AreaCode } from '../src/types.ts';

export interface Comparison {
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly changed: readonly string[];
  /** True when the update is safe: it opens ready for review, not as a draft. */
  readonly safe: boolean;
  /** The comparison as text, for the description of the pull request. */
  readonly summary: string;
}

const percent = (share: number): string =>
  `${String(Math.round(share * 100))}%`;

// A list longer than this says no more to a reader.
const MAX_LISTED = 200;

function line(label: string, codes: readonly string[]): string {
  const more = codes.length - MAX_LISTED;
  const listed = [
    ...codes.slice(0, MAX_LISTED),
    ...(more > 0 ? [`and ${String(more)} more`] : []),
  ];
  return `${label} (${String(codes.length)}): ${codes.length === 0 ? 'none' : listed.join(', ')}`;
}

// '+1 303 US', or '+44 GB' for a country.
const codeOf = ({ countryCode, areaCode, country }: AreaCode): string =>
  [`+${countryCode}`, areaCode, country]
    .filter(part => part !== undefined)
    .join(' ');

function verdict(
  removed: readonly string[],
  share: number,
  maxShare: number,
): string {
  if (removed.length === 0 && share <= maxShare) {
    return `This update is safe: it removes no area code and changes ${percent(share)} of the records. It is released once every check passes.`;
  }
  const reasons = [
    ...(removed.length > 0 ? ['it removes area codes'] : []),
    ...(share > maxShare
      ? [
          `it changes ${percent(share)} of the records, over the ${percent(maxShare)} a safe update may change`,
        ]
      : []),
  ];
  return `This update opens as a draft, to be checked closely: ${reasons.join(', and ')}.`;
}

const codesOf = (
  records: readonly AreaCode[],
  test: (record: AreaCode) => boolean,
): readonly string[] => records.filter(test).map(codeOf);

/** What changes from before to after. maxShare is the share of changed records, 0 to 1, that a safe update may change. */
export function compareAreaCodes(
  before: readonly AreaCode[],
  after: readonly AreaCode[],
  maxShare: number,
): Comparison {
  const old = new Map(before.map(record => [codeOf(record), record]));
  const codes = new Set(after.map(codeOf));
  const added = codesOf(after, record => !old.has(codeOf(record)));
  const removed = codesOf(before, record => !codes.has(codeOf(record)));
  const changed = codesOf(after, record => {
    const previous = old.get(codeOf(record));
    return previous !== undefined && !isDeepStrictEqual(previous, record);
  });
  const nowhere = codesOf(
    after,
    record => record.type === 'geographic' && record.location === undefined,
  );
  const share = changed.length / Math.max(before.length, 1);
  const summary = [
    line('Added', added),
    line('Removed', removed),
    line('Changed', changed),
    `Geographic codes with no location: ${String(nowhere.length)}`,
    '',
    verdict(removed, share, maxShare),
  ].join('\n');
  const safe = removed.length === 0 && share <= maxShare;
  return { added, removed, changed, safe, summary };
}
