import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readFirstSheet, sheetRows } from '../../update/xlsx.mts';
import { failsOnlyWith, XLSX } from './fixtures.mts';

describe('readFirstSheet', () => {
  it('reads shared, rich, inline and number cells into their columns', () => {
    expect(readFirstSheet(XLSX)).toEqual([
      ['State', 'NPA'],
      ['CO', '', "Ben & Jerry's"],
      ['a < b', '303', ...Array<string>(24).fill(''), '7'],
    ]);
  });
});

describe('sheetRows', () => {
  it('decodes numeric character references', () => {
    const sheet =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>&#233;&#x41;</t></is></c></row>';
    expect(sheetRows(sheet, [])).toEqual([['\u00e9A']]);
  });

  it('keeps an entity it does not know, and reads an empty cell as empty text', () => {
    const sheet =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>&nbsp;</t></is></c><c r="B1"/><c r="C1"><v>1</v></c></row>';
    expect(sheetRows(sheet, [])).toEqual([['&nbsp;', '', '1']]);
  });

  it('refuses a shared string that does not exist', () => {
    const sheet = '<row r="1"><c r="B1" t="s"><v>4</v></c></row>';
    expect(() => sheetRows(sheet, ['a'])).toThrow(
      'XLSX: cell B1 points at shared string 4, and there are 1',
    );
  });

  it('refuses a cell without a reference', () => {
    expect(() => sheetRows('<row><c t="s"><v>0</v></c></row>', ['a'])).toThrow(
      'XLSX: a cell has no reference such as A1',
    );
  });
});

const LETTERS = 26;

// A is column 0, Z is 25 and AA is 26.
function columnName(index: number): string {
  let name = '';
  let rest = index + 1;
  while (rest > 0) {
    const letter = (rest - 1) % LETTERS;
    name = `${String.fromCharCode(65 + letter)}${name}`;
    rest = (rest - 1 - letter) / LETTERS;
  }
  return name;
}

const escapeXml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

// Writes each value as a cell of its own type: inline text, or a shared string.
function writeSheet(
  rows: readonly (readonly string[])[],
  shared: boolean,
): string {
  const cell = (value: string, row: number, column: number): string => {
    const reference = `${columnName(column)}${String(row + 1)}`;
    return shared
      ? `<c r="${reference}" t="s"><v>${String(rows.flat().indexOf(value))}</v></c>`
      : `<c r="${reference}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
  };
  const body = rows
    .map(
      (values, row) =>
        `<row r="${String(row + 1)}">${values.map((value, column) => cell(value, row, column)).join('')}</row>`,
    )
    .join('');
  return `<worksheet><sheetData>${body}</sheetData></worksheet>`;
}

// Rows of cells with any type, and a body made of the pieces of a worksheet in any order.
const piece = fc.constantFrom(
  '<row>',
  '</row>',
  '<c r="A1">',
  '<c>',
  '</c>',
  '<c r="C3"/>',
  '<is><t>',
  '</t></is>',
  '<v>',
  '</v>',
  '&amp;',
  '&#1;',
  '&#x41;',
  '&#x110000;',
  '&#99999999;',
  '-',
  '0',
  '7',
  'x',
);
const cellLike = fc
  .tuple(
    fc.constantFrom('A1', 'B2', 'AA3'),
    fc.constantFrom('', ' t="s"', ' t="inlineStr"', ' t="n"'),
    fc.array(piece, { maxLength: 6 }),
  )
  .map(
    ([reference, type, body]) =>
      `<c r="${reference}"${type}><v>${body.join('')}</v><is><t>${body.join('')}</t></is></c>`,
  );
const sheetLike = fc
  .array(
    fc.oneof(
      cellLike.map(cell => `<row>${cell}</row>`),
      piece,
    ),
    { maxLength: 8 },
  )
  .map(parts => parts.join(''));

describe('sheetRows, for any input', () => {
  it('fails on a shared string index that is not a whole number', () => {
    for (const index of ['-0', '1x', ' 0', '']) {
      expect(() =>
        sheetRows(`<row><c r="A1" t="s"><v>${index}</v></c></row>`, ['a']),
      ).toThrow(
        `XLSX: cell A1 points at shared string ${index}, and there are 1`,
      );
    }
  });

  it('fails on a character reference to no character', () => {
    expect(() =>
      sheetRows('<row><c r="A1"><v>&#x110000;</v></c></row>', []),
    ).toThrow('XLSX: &#x110000; is not a character');
  });

  it('reads back any rows written as inline text or as shared strings', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.array(fc.string({ unit: 'grapheme' }), {
            minLength: 1,
            maxLength: 30,
          }),
          { maxLength: 5 },
        ),
        fc.boolean(),
        (rows, shared) => {
          expect(sheetRows(writeSheet(rows, shared), rows.flat())).toEqual(
            rows,
          );
        },
      ),
    );
  });

  it('reads any worksheet, or fails with its own error', async () => {
    await fc.assert(
      fc.property(
        sheetLike,
        fc.array(fc.string(), { maxLength: 3 }),
        (xml, shared) => {
          failsOnlyWith(() => {
            sheetRows(xml, shared);
          }, 'XLSX: ');
        },
      ),
    );
  });
});
