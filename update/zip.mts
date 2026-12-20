// Reads one file out of a zip archive. The layout is the one of PKWARE's APPNOTE.TXT,
// section 4.3: an end of central directory record at the end, a central directory entry for
// each file, and a local file header in front of the data of each file. Zip64 is not read:
// the sources are far smaller than 4 GiB.

import { inflateRawSync } from 'node:zlib';

const END_SIGNATURE = 0x06054b50;
const ENTRY_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const END_SIZE = 22;
const ENTRY_SIZE = 46;
const LOCAL_SIZE = 30;
const MAX_COMMENT = 0xffff;
const STORED = 0;
const DEFLATED = 8;

interface Entry {
  readonly name: string;
  readonly method: number;
  readonly compressedSize: number;
  readonly localHeader: number;
}

// The end record is the last thing in the archive, followed only by a comment of at most
// 65535 bytes, so it is searched for from the end.
function findEnd(view: DataView): number {
  const lowest = Math.max(0, view.byteLength - END_SIZE - MAX_COMMENT);
  for (let at = view.byteLength - END_SIZE; at >= lowest; at -= 1) {
    if (view.getUint32(at, true) === END_SIGNATURE) {
      return at;
    }
  }
  throw new Error(
    'not a zip archive: it has no end of central directory record',
  );
}

// Throws when the archive ends before `end`: an offset or a size in it points past its end.
function within(view: DataView, end: number, what: string): void {
  if (end > view.byteLength) {
    throw new Error(`the zip archive ends inside ${what}`);
  }
}

function readEntry(archive: Uint8Array, view: DataView, at: number): Entry {
  const what = `the central directory entry at ${String(at)}`;
  within(view, at + ENTRY_SIZE, what);
  within(view, at + entrySize(view, at), what);
  if (view.getUint32(at, true) !== ENTRY_SIGNATURE) {
    throw new Error(
      `the zip archive has no central directory entry at ${String(at)}`,
    );
  }
  const nameStart = at + ENTRY_SIZE;
  const nameEnd = nameStart + view.getUint16(at + 28, true);
  return {
    name: Buffer.from(archive.subarray(nameStart, nameEnd)).toString('utf8'),
    method: view.getUint16(at + 10, true),
    compressedSize: view.getUint32(at + 20, true),
    localHeader: view.getUint32(at + 42, true),
  };
}

function entrySize(view: DataView, at: number): number {
  const nameLength = view.getUint16(at + 28, true);
  const extraLength = view.getUint16(at + 30, true);
  const commentLength = view.getUint16(at + 32, true);
  return ENTRY_SIZE + nameLength + extraLength + commentLength;
}

function findEntry(archive: Uint8Array, view: DataView, name: string): Entry {
  const end = findEnd(view);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index += 1) {
    const entry = readEntry(archive, view, at);
    if (entry.name === name) {
      return entry;
    }
    at += entrySize(view, at);
  }
  throw new Error(`the zip archive has no file ${name}`);
}

function compressedData(
  archive: Uint8Array,
  view: DataView,
  entry: Entry,
): Uint8Array {
  const at = entry.localHeader;
  within(view, at + LOCAL_SIZE, `the local file header of ${entry.name}`);
  if (view.getUint32(at, true) !== LOCAL_SIGNATURE) {
    throw new Error(
      `${entry.name} in the zip archive does not start with a local file header`,
    );
  }
  const start =
    at +
    LOCAL_SIZE +
    view.getUint16(at + 26, true) +
    view.getUint16(at + 28, true);
  within(view, start + entry.compressedSize, `the data of ${entry.name}`);
  return archive.subarray(start, start + entry.compressedSize);
}

/** The bytes of the file `name` in the zip archive. Throws when it cannot be read. */
export function readZipEntry(archive: Uint8Array, name: string): Uint8Array {
  const view = new DataView(
    archive.buffer,
    archive.byteOffset,
    archive.byteLength,
  );
  const entry = findEntry(archive, view, name);
  if (entry.method !== STORED && entry.method !== DEFLATED) {
    throw new Error(
      `${name} in the zip archive uses compression method ${String(entry.method)}; only ${String(STORED)} and ${String(DEFLATED)} are read`,
    );
  }
  const data = compressedData(archive, view, entry);
  if (entry.method === STORED) {
    return data;
  }
  try {
    return inflateRawSync(data);
  } catch (caught) {
    throw new Error(
      `${name} in the zip archive is not deflated data that inflates`,
      { cause: caught },
    );
  }
}
