import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../update/csv.mts';
import { failsOnlyWith } from './fixtures.mts';

describe('parseCsv', () => {
  it('reads rows that end with CRLF or LF', () => {
    expect(parseCsv('a,b\r\nc,d\ne,f\n')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e', 'f'],
    ]);
  });

  it('reads a last row without a line end', () => {
    expect(parseCsv('a,b\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });

  it('reads quoted fields with commas, doubled quotes and line ends inside', () => {
    expect(parseCsv('"a,b","say ""hi""","two\r\nlines"\n')).toEqual([
      ['a,b', 'say "hi"', 'two\r\nlines'],
    ]);
  });

  it('keeps empty fields, the last one too', () => {
    expect(parseCsv(',a,,\n""\n')).toEqual([['', 'a', '', ''], ['']]);
  });

  it('reads no rows from empty text', () => {
    expect(parseCsv('')).toEqual([]);
  });

  it('refuses a quote that is not closed', () => {
    expect(() => parseCsv('a,"b\n')).toThrow(
      'CSV: the quote at character 2 is not closed',
    );
  });

  it('refuses text after a closing quote', () => {
    expect(() => parseCsv('"a"b,c\n')).toThrow(
      'CSV: character 3 follows a field, where a comma or a line end belongs',
    );
  });
});

// Writes rows the way RFC 4180 allows: every field in quotes, a quote in a field doubled.
function writeCsv(
  rows: readonly (readonly string[])[],
  lineEnd: string,
  endsWithLineEnd: boolean,
): string {
  const text = rows
    .map(fields =>
      fields.map(value => `"${value.replaceAll('"', '""')}"`).join(','),
    )
    .join(lineEnd);
  return endsWithLineEnd && rows.length > 0 ? `${text}${lineEnd}` : text;
}

// Text made mostly of the characters CSV gives a meaning to.
const csvLike = fc.string({ unit: fc.constantFrom('a', ',', '"', '\r', '\n') });

describe('parseCsv, for any input', () => {
  it('reads back any rows written as CSV', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.array(fc.string({ unit: 'grapheme' }), { minLength: 1 })),
        fc.constantFrom('\r\n', '\n'),
        fc.boolean(),
        (rows, lineEnd, endsWithLineEnd) => {
          expect(parseCsv(writeCsv(rows, lineEnd, endsWithLineEnd))).toEqual(
            rows,
          );
        },
      ),
    );
  });

  it('reads any text, or fails with its own error', async () => {
    await fc.assert(
      fc.property(csvLike, text => {
        failsOnlyWith(() => {
          parseCsv(text);
        }, 'CSV: ');
      }),
    );
  });
});
