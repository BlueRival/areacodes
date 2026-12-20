// Reads the cells of the first worksheet of an Excel workbook as text. The layout is the one
// of ECMA-376 Part 1, SpreadsheetML: xl/sharedStrings.xml holds a list of strings (si), and
// each cell (c) of a row of xl/worksheets/sheet1.xml has a reference such as B2 (r), a type
// (t), and a value (v), which for the type s is the index of a shared string. A cell of the
// type inlineStr holds its text in is. Text may be split into runs (r), and a phonetic run
// (rPh) is a reading aid, not part of the text.

import { readZipEntry } from './zip.mts';

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};
const LETTERS = 26;
const HIGHEST_CODE_POINT = 0x10ffff;

// The character with the code point, as a reference such as &#233; or &#xE9; gives it.
function character(code: number, name: string): string {
  if (code > HIGHEST_CODE_POINT) {
    throw new Error(`XLSX: &${name}; is not a character`);
  }
  return String.fromCodePoint(code);
}

// The character that an entity such as amp, #233 or #xE9 stands for, or undefined.
function entity(name: string): string | undefined {
  if (name.startsWith('#x')) {
    return character(Number.parseInt(name.slice(2), 16), name);
  }
  if (name.startsWith('#')) {
    return character(Number.parseInt(name.slice(1), 10), name);
  }
  return ENTITIES[name];
}

function decodeXml(xml: string): string {
  return xml.replaceAll(
    /&(#x[\da-f]+|#\d+|\w+);/giu,
    (whole, name: string) => entity(name) ?? whole,
  );
}

// The text of an si or is element: its t elements joined, without those of phonetic runs.
function text(xml: string): string {
  const withoutPhonetic = xml.replaceAll(/<rPh\b[\s\S]*?<\/rPh>/gu, '');
  const runs = withoutPhonetic.matchAll(/(?<=<t\b[^>]*>)[\s\S]*?(?=<\/t>)/gu);
  return [...runs].map(run => decodeXml(run[0])).join('');
}

function sharedStrings(xml: string): readonly string[] {
  const items = xml.matchAll(/(?<=<si\b[^>]*>)[\s\S]*?(?=<\/si>)/gu);
  return [...items].map(item => text(item[0]));
}

// A is column 0, Z is 25 and AA is 26.
function columnIndex(letters: string): number {
  let index = 0;
  for (const letter of letters) {
    index = index * LETTERS + letter.charCodeAt(0) - 'A'.charCodeAt(0) + 1;
  }
  return index - 1;
}

interface Cell {
  readonly reference: string;
  readonly type: string;
  readonly body: string;
}

function cellText(cell: Cell, shared: readonly string[]): string {
  if (cell.type === 'inlineStr') {
    return text(cell.body);
  }
  const value = decodeXml(
    /(?<=<v>)[\s\S]*?(?=<\/v>)/u.exec(cell.body)?.[0] ?? '',
  );
  if (cell.type !== 's') {
    return value;
  }
  // Only a whole number is an index: parseInt would read 1x as 1 and -0 as 0.
  const string = /^\d+$/u.test(value)
    ? shared[Number.parseInt(value, 10)]
    : undefined;
  if (string === undefined) {
    throw new Error(
      `XLSX: cell ${cell.reference} points at shared string ${value}, and there are ${String(shared.length)}`,
    );
  }
  return string;
}

// A cell is <c attributes/> when it is empty, or <c attributes>body</c>.
function parseCell(xml: string): Cell {
  const tagEnd = xml.indexOf('>');
  const attributes = xml.slice(0, tagEnd);
  const reference = /(?<=\br=")[A-Z]+\d+(?=")/u.exec(attributes)?.[0];
  if (reference === undefined) {
    throw new Error('XLSX: a cell has no reference such as A1');
  }
  return {
    reference,
    type: /(?<=\bt=")\w+(?=")/u.exec(attributes)?.[0] ?? 'n',
    body: xml.endsWith('/>') ? '' : xml.slice(tagEnd + 1, -'</c>'.length),
  };
}

function cells(rowXml: string): readonly Cell[] {
  const found = rowXml.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/gu);
  return [...found].map(match => parseCell(match[0]));
}

function row(rowXml: string, shared: readonly string[]): readonly string[] {
  const values: string[] = [];
  for (const cell of cells(rowXml)) {
    const index = columnIndex(cell.reference.replaceAll(/\d/gu, ''));
    while (values.length < index) {
      values.push('');
    }
    values[index] = cellText(cell, shared);
  }
  return values;
}

/** The rows of a worksheet, given its XML and the shared strings of its workbook. */
export function sheetRows(
  sheetXml: string,
  shared: readonly string[],
): readonly (readonly string[])[] {
  const rows = sheetXml.matchAll(/(?<=<row\b[^>]*>)[\s\S]*?(?=<\/row>)/gu);
  return [...rows].map(match => row(match[0], shared));
}

/** The rows of the first worksheet of the workbook, each a list of the text of its cells. */
export function readFirstSheet(
  workbook: Uint8Array,
): readonly (readonly string[])[] {
  const read = (name: string): string =>
    Buffer.from(readZipEntry(workbook, name)).toString('utf8');
  return sheetRows(
    read('xl/worksheets/sheet1.xml'),
    sharedStrings(read('xl/sharedStrings.xml')),
  );
}
