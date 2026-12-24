// The check of the packed files, run the way npm run check:files runs it: as a command of its
// own, with its input in the environment. pack-rules.test.mts tests the rules themselves.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'vitest';

const SCRIPT = fileURLToPath(
  new URL('../../bin/pack-files.mts', import.meta.url),
);

// What the command left behind.
interface Ran {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

// The command gets only these variables, so one of the machine cannot change what it does.
function run(manifest: string, packed: string): Ran {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT], {
    env: { MANIFEST: manifest, PACKED: packed },
    encoding: 'utf8',
  });
  return { status, stdout, stderr };
}

describe('pack-files, run as a command', () => {
  it('passes when the package holds what package.json allows and names', () => {
    assert.deepEqual(
      run(
        '{"name":"x","files":["dist"],"main":"dist/index.js"}',
        'package/package.json\npackage/dist/index.js\n',
      ),
      { status: 0, stdout: '', stderr: '' },
    );
  });

  it('reads exports with conditions inside import and require', () => {
    assert.deepEqual(
      run(
        '{"files":["dist"],"exports":{".":{"import":{"default":"./dist/index.mjs"},"require":{"default":"./dist/index.js"}}}}',
        'package/package.json\npackage/dist/index.js\n',
      ),
      {
        status: 1,
        stdout: '',
        stderr:
          'dist/index.mjs is named in package.json, but it is not in the package.\n',
      },
    );
  });

  it('fails, and names each problem, when it does not', () => {
    assert.deepEqual(
      run(
        '{"files":["dist"],"main":"dist/index.js"}',
        'package/package.json\npackage/notes.txt\n',
      ),
      {
        status: 1,
        stdout: '',
        stderr:
          'notes.txt is in the package, but "files" in package.json does not allow it.\n' +
          'dist is in "files" in package.json, but nothing in the package matches it.\n' +
          'dist/index.js is named in package.json, but it is not in the package.\n',
      },
    );
  });

  it('fails, and says why, when MANIFEST has no files', () => {
    const ran = run('{"main":"index.js"}', 'package/index.js');

    assert.equal(ran.status, 1);
    assert.match(
      ran.stderr,
      /^MANIFEST is not a package.json with "files":\n /u,
    );
  });
});
