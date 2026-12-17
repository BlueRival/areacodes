import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../update/csv.mts';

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
