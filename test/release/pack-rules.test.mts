import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  packProblems,
  type PackManifest,
} from '../../.github/scripts/pack-rules.mts';

const MANIFEST: PackManifest = {
  files: ['dist', 'LICENSE', 'README.md'],
  main: 'dist/index.js',
  types: 'dist/index.d.ts',
  exports: {
    '.': { types: './dist/index.d.ts', default: './dist/index.js' },
    './package.json': './package.json',
  },
};

const PACKED = [
  'package.json',
  'README.md',
  'LICENSE',
  'dist/index.js',
  'dist/index.d.ts',
  'dist/data.js',
];

describe('packProblems', () => {
  it('finds none when the package holds what files allows and package.json names', () => {
    assert.deepEqual(packProblems(MANIFEST, PACKED), []);
  });

  it('names a file that files does not allow', () => {
    assert.deepEqual(
      packProblems(MANIFEST, [...PACKED, 'test/unit/phone.test.ts']),
      [
        'test/unit/phone.test.ts is in the package, but "files" in package.json does not allow it.',
      ],
    );
  });

  it('allows what npm always packs, in any case and with any extension', () => {
    const manifest = {
      ...MANIFEST,
      files: ['dist'],
      bin: { codes: 'bin/codes.js' },
    };
    const packed = [
      'package.json',
      'readme.markdown',
      'Licence.txt',
      'bin/codes.js',
      'dist/index.js',
      'dist/index.d.ts',
    ];

    assert.deepEqual(packProblems(manifest, packed), []);
  });

  it('allows the file of a bin given as one path', () => {
    const manifest = { ...MANIFEST, bin: 'cli.js' };

    assert.deepEqual(packProblems(manifest, [...PACKED, 'cli.js']), []);
  });

  it('does not take a folder that only starts with the name of an allowed one', () => {
    assert.deepEqual(packProblems(MANIFEST, [...PACKED, 'dist-old/index.js']), [
      'dist-old/index.js is in the package, but "files" in package.json does not allow it.',
    ]);
  });

  it('names an entry of files that nothing in the package matches', () => {
    const packed = PACKED.filter(path => path !== 'LICENSE');

    assert.deepEqual(packProblems(MANIFEST, packed), [
      'LICENSE is in "files" in package.json, but nothing in the package matches it.',
    ]);
  });

  it('names a file that main, types or exports points to and the package lacks', () => {
    const packed = PACKED.filter(path => path !== 'dist/index.d.ts');

    assert.deepEqual(packProblems(MANIFEST, packed), [
      'dist/index.d.ts is named in package.json, but it is not in the package.',
    ]);
  });

  it('names a missing file of a condition inside import or require', () => {
    const manifest: PackManifest = {
      ...MANIFEST,
      exports: {
        '.': {
          import: { types: './dist/index.d.mts', default: './dist/index.mjs' },
          require: { types: './dist/index.d.ts', default: './dist/index.js' },
        },
      },
    };

    assert.deepEqual(packProblems(manifest, [...PACKED, 'dist/index.mjs']), [
      'dist/index.d.mts is named in package.json, but it is not in the package.',
    ]);
  });

  it('names a missing file of a bin', () => {
    const manifest = { ...MANIFEST, bin: { codes: './bin/codes.js' } };

    assert.deepEqual(packProblems(manifest, PACKED), [
      'bin/codes.js is named in package.json, but it is not in the package.',
    ]);
  });

  it('refuses a pattern in files, which it cannot read', () => {
    const manifest = {
      ...MANIFEST,
      files: ['dist/*.js', 'LICENSE', 'README.md'],
    };

    assert.deepEqual(packProblems(manifest, PACKED), [
      '"files" in package.json holds the pattern dist/*.js. This check reads file and folder names only.',
    ]);
  });

  it('reads a files entry with a slash at its end as the folder', () => {
    const manifest = { ...MANIFEST, files: ['dist/', 'LICENSE', 'README.md'] };

    assert.deepEqual(packProblems(manifest, PACKED), []);
  });
});
