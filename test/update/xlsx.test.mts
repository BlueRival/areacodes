import { describe, expect, it } from 'vitest';
import { readFirstSheet, sheetRows } from '../../update/xlsx.mts';
import { XLSX } from './fixtures.mts';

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
