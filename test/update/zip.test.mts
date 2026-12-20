import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readZipEntry } from '../../update/zip.mts';
import { failsOnlyWith, LINES, storedZip, ZIP } from './fixtures.mts';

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

  it('refuses a central directory that starts past the end of the archive', () => {
    const broken = patched(0x06054b50, 16, 0xffff);
    expect(() => readZipEntry(broken, 'stored.txt')).toThrow(
      'the zip archive ends inside the central directory entry at 65535',
    );
  });

  it('refuses a local file header past the end of the archive', () => {
    const broken = patched(0x02014b50, 42, 0xffff);
    expect(() => readZipEntry(broken, 'stored.txt')).toThrow(
      'the zip archive ends inside the local file header of stored.txt',
    );
  });

  it('refuses a file whose data runs past the end of the archive', () => {
    const broken = patched(0x02014b50, 20, 0xffff);
    expect(() => readZipEntry(broken, 'stored.txt')).toThrow(
      'the zip archive ends inside the data of stored.txt',
    );
  });

  it('refuses deflated data that does not inflate', () => {
    const broken = patched(0x02014b50, 10, 8);
    expect(() => readZipEntry(broken, 'stored.txt')).toThrow(
      'stored.txt in the zip archive is not deflated data that inflates',
    );
  });
});

describe('readZipEntry, for any input', () => {
  it('reads back every file of any archive', async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(
          fc.tuple(
            fc.string({ unit: 'grapheme', minLength: 1, maxLength: 20 }),
            fc.string({ unit: 'grapheme' }),
          ),
          { minLength: 1, maxLength: 5, selector: ([name]) => name },
        ),
        files => {
          const archive = storedZip(Object.fromEntries(files));
          for (const [name, content] of files) {
            expect(text(readZipEntry(archive, name))).toBe(content);
          }
        },
      ),
    );
  });

  it('reads an archive with any bytes changed, or fails with its own error', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.nat(ZIP.length - 1), fc.nat(255)), {
          minLength: 1,
          maxLength: 4,
        }),
        fc.constantFrom('stored.txt', 'deflated.txt'),
        (changes, name) => {
          const archive = Buffer.from(ZIP);
          for (const [at, value] of changes) {
            archive[at] = value;
          }
          failsOnlyWith(() => {
            readZipEntry(archive, name);
          }, 'zip archive');
        },
      ),
    );
  });

  it('reads any bytes, or fails with its own error', async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ maxLength: 200 }), bytes => {
        failsOnlyWith(() => {
          readZipEntry(bytes, 'stored.txt');
        }, 'zip archive');
      }),
    );
  });
});
