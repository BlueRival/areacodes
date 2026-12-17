import { describe, expect, it } from 'vitest';
import { readZipEntry } from '../../update/zip.mts';
import { LINES, ZIP } from './fixtures.mts';

const text = (bytes: Uint8Array): string => Buffer.from(bytes).toString('utf8');

// The archive with one 16-bit field changed, `offset` bytes into the first record that
// starts with `signature`.
function patched(signature: number, offset: number, value: number): Buffer {
  const copy = Buffer.from(ZIP);
  const record = copy.indexOf(
    Buffer.from(signature.toString(16).padStart(8, '0'), 'hex').toReversed(),
  );
  copy.writeUInt16LE(value, record + offset);
  return copy;
}

describe('readZipEntry', () => {
  it('reads a stored file', () => {
    expect(text(readZipEntry(ZIP, 'stored.txt'))).toBe('hello, stored\n');
  });

  it('reads a deflated file', () => {
    expect(text(readZipEntry(ZIP, 'deflated.txt'))).toBe(LINES);
  });

  it('finds the directory behind an archive comment', () => {
    const comment = Buffer.from('a comment at the end');
    const withComment = Buffer.concat([ZIP, comment]);
    withComment.writeUInt16LE(comment.length, ZIP.length - 2);
    expect(text(readZipEntry(withComment, 'stored.txt'))).toBe(
      'hello, stored\n',
    );
  });

  it('names a file the archive does not hold', () => {
    expect(() => readZipEntry(ZIP, 'other.txt')).toThrow(
      'the zip archive has no file other.txt',
    );
  });

  it('refuses bytes that are not a zip archive', () => {
    expect(() => readZipEntry(Buffer.from('not a zip'), 'stored.txt')).toThrow(
      'not a zip archive: it has no end of central directory record',
    );
  });

  it('refuses a compression method other than stored and deflated', () => {
    const bzip2 = patched(0x02014b50, 10, 12);
    expect(() => readZipEntry(bzip2, 'stored.txt')).toThrow(
      'stored.txt in the zip archive uses compression method 12; only 0 and 8 are read',
    );
  });

  it('refuses a central directory that does not start where the end record says', () => {
    const broken = patched(0x02014b50, 0, 0);
    expect(() => readZipEntry(broken, 'stored.txt')).toThrow(
      'the zip archive has no central directory entry at 132',
    );
  });

  it('refuses a directory entry that does not point at a file', () => {
    const broken = patched(0x04034b50, 0, 0);
    expect(() => readZipEntry(broken, 'stored.txt')).toThrow(
      'stored.txt in the zip archive does not start with a local file header',
    );
  });
});
