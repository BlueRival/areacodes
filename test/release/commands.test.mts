// Each script, run the way a workflow runs it: as a command of its own, with its input in
// the environment and on the command line. The rules themselves are tested where they are
// written. These tests cover what only a real run shows: that Node.js loads the script, that
// it reads its input, and what it prints and exits with.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { type GitEnvironment } from '../../.github/scripts/git.mts';
import { makeRepo, removeRepo } from './repo.mts';

const SCRIPTS = fileURLToPath(
  new URL('../../.github/scripts/', import.meta.url),
);

// What a command left behind.
interface Ran {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

// Where a command runs, and with which environment variables.
interface Place {
  readonly cwd: string;
  readonly environment: GitEnvironment;
}

// The command gets only the variables named here, and the search path, so that a variable
// of the machine the tests run on cannot change what it does.
function run(script: string, args: readonly string[], place: Place): Ran {
  const ran = spawnSync(process.execPath, [`${SCRIPTS}${script}`, ...args], {
    cwd: place.cwd,
    env: { PATH: process.env['PATH'], ...place.environment },
    encoding: 'utf8',
  });
  return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr };
}

// A script that does not read a repository runs here.
const ANYWHERE = SCRIPTS;

describe('a release script that reads no repository, run as a command', () => {
  it('rerun prints rerun, and why, when GitHub found no runner for every failed job', () => {
    const ran = run('rerun.mts', [], {
      cwd: ANYWHERE,
      environment: {
        ATTEMPT: '1',
        JOBS: JSON.stringify([
          {
            name: 'Real run / macOS arm64, Node 22',
            annotations: [
              'The job was not acquired by Runner of type hosted even after multiple attempts',
            ],
          },
        ]),
      },
    });

    assert.deepEqual(ran, {
      status: 0,
      stdout:
        'rerun: GitHub found no runner for: Real run / macOS arm64, Node 22\n',
      stderr: '',
    });
  });

  it('rerun prints stop, and why, when a job failed on its own', () => {
    const ran = run('rerun.mts', [], {
      cwd: ANYWHERE,
      environment: {
        ATTEMPT: '1',
        JOBS: '[{"name":"Lint","annotations":["Process completed with exit code 1."]}]',
      },
    });

    assert.deepEqual(ran, {
      status: 0,
      stdout: 'stop: Lint failed on its own\n',
      stderr: '',
    });
  });

  it('rerun fails, and says why, when JOBS is not a list of jobs', () => {
    const ran = run('rerun.mts', [], {
      cwd: ANYWHERE,
      environment: { ATTEMPT: '1', JOBS: '{"name":"Lint"}' },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(ran.stderr, /^JOBS is not a list of jobs:\n /u);
  });

  it('merge-turn prints what this turn of the merge loop does, and why', () => {
    const tip = 'e'.repeat(40);
    const ran = run('merge-turn.mts', [], {
      cwd: ANYWHERE,
      environment: {
        TIP: tip,
        TURN: '1',
        SINCE: '2026-12-21T18:00:00Z',
        RERAN: 'false',
        NOW: JSON.stringify({
          state: 'OPEN',
          headRefOid: '2'.repeat(40),
        }),
        CHECKS: '[]',
      },
    });

    assert.deepEqual(ran, {
      status: 0,
      stdout: `wait: GitHub does not show the queue's commit ${tip} as the head yet\n`,
      stderr: '',
    });
  });

  it('merge-turn reads the checks as gh pr checks prints them', () => {
    const tip = 'e'.repeat(40);
    const ran = run('merge-turn.mts', [], {
      cwd: ANYWHERE,
      environment: {
        TIP: tip,
        TURN: '3',
        SINCE: '2026-12-21T18:00:00Z',
        RERAN: 'false',
        NOW: JSON.stringify({ state: 'OPEN', headRefOid: tip }),
        CHECKS: JSON.stringify([
          {
            name: 'CI',
            bucket: 'fail',
            startedAt: '2026-12-21T17:00:00Z',
            link: 'https://github.com/o/r/actions/runs/111/job/9',
          },
          // The status the queue sets itself has no link.
          {
            name: 'Version',
            bucket: 'pass',
            startedAt: '2026-12-21T18:01:00Z',
            link: '',
          },
        ]),
      },
    });

    assert.deepEqual(ran, {
      status: 0,
      stdout: 'rerun: 111\n',
      stderr: '',
    });
  });

  it('merge-turn fails, and says why, when CHECKS is not a list of checks', () => {
    const ran = run('merge-turn.mts', [], {
      cwd: ANYWHERE,
      environment: {
        TIP: 'e'.repeat(40),
        TURN: '1',
        SINCE: '2026-12-21T18:00:00Z',
        RERAN: 'false',
        NOW: '{"state":"OPEN","headRefOid":"x"}',
        CHECKS: '[{"name":"CI","bucket":"green"}]',
      },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(ran.stderr, /^CHECKS is not a list of checks:\n /u);
  });

  it('admission prints the admin who approved the head commit', () => {
    const head = 'a'.repeat(40);
    const ran = run('admission.mts', [], {
      cwd: ANYWHERE,
      environment: {
        HEAD: head,
        BOT_NAME: 'bluerival-release-bot[bot]',
        APPROVALS: JSON.stringify([
          { login: 'wes', role: 'write', commit: head },
          { login: 'ada', role: 'admin', commit: head },
        ]),
      },
    });

    assert.deepEqual(ran, { status: 0, stdout: 'ada\n', stderr: '' });
  });

  it('admission prints nothing when only the write role approved', () => {
    const head = 'a'.repeat(40);
    const ran = run('admission.mts', [], {
      cwd: ANYWHERE,
      environment: {
        HEAD: head,
        BOT_NAME: 'bluerival-release-bot[bot]',
        APPROVALS: JSON.stringify([
          { login: 'wes', role: 'write', commit: head },
        ]),
      },
    });

    assert.deepEqual(ran, { status: 0, stdout: '', stderr: '' });
  });

  it('admission fails, and says why, when APPROVALS is not a list of approvals', () => {
    const ran = run('admission.mts', [], {
      cwd: ANYWHERE,
      environment: {
        HEAD: 'a'.repeat(40),
        BOT_NAME: 'bluerival-release-bot[bot]',
        APPROVALS: '{"login":"ada"}',
      },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(ran.stderr, /^APPROVALS is not a list of approvals:\n /u);
  });

  it('publish-tag prints latest for a version above the latest on npm', () => {
    const ran = run('publish-tag.mts', [], {
      cwd: ANYWHERE,
      environment: { VERSION: '4.1.13', LATEST: '4.1.12' },
    });

    assert.deepEqual(ran, { status: 0, stdout: 'latest\n', stderr: '' });
  });

  it('publish-tag prints latest-<major> for a version of an older major line', () => {
    const ran = run('publish-tag.mts', [], {
      cwd: ANYWHERE,
      environment: { VERSION: '3.2.7', LATEST: '4.1.13' },
    });

    assert.deepEqual(ran, { status: 0, stdout: 'latest-3\n', stderr: '' });
  });

  it('publish-tag fails, and says why, without LATEST', () => {
    const ran = run('publish-tag.mts', [], {
      cwd: ANYWHERE,
      environment: { VERSION: '4.1.12' },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(ran.stderr, /^VERSION or LATEST is not valid:\n {2}LATEST: /u);
  });

  it('release-order passes for the next version', () => {
    const ran = run('release-order.mts', [], {
      cwd: ANYWHERE,
      environment: { VERSION: '4.1.13', PUBLISHED: '["4.1.11","4.1.12"]' },
    });

    assert.deepEqual(ran, { status: 0, stdout: '', stderr: '' });
  });

  it('release-order fails, and says why, for a version that skips one', () => {
    const ran = run('release-order.mts', [], {
      cwd: ANYWHERE,
      environment: { VERSION: '4.1.13', PUBLISHED: '["4.1.11"]' },
    });

    assert.deepEqual(ran, {
      status: 1,
      stdout: '',
      stderr:
        '4.1.13 does not follow 4.1.11, the highest version on npm below it: the next is ' +
        '4.1.12, 4.2.0 or 5.0.0. No version is skipped: release the one before it first.\n',
    });
  });

  it('release-notes prints the change log entries of the version', () => {
    const folder = mkdtempSync(join(tmpdir(), 'release-notes-'));
    try {
      writeFileSync(
        join(folder, 'CHANGELOG.md'),
        '# Change log\n\n## 4.1.13 - 2026-01-02\n\n- Fixed: a.\n\n## 4.1.12 - 2026-01-01\n\n- Fixed: b.\n',
      );
      assert.deepEqual(
        run('release-notes.mts', ['CHANGELOG.md'], {
          cwd: folder,
          environment: { VERSION: '4.1.13' },
        }),
        { status: 0, stdout: '- Fixed: a.\n', stderr: '' },
      );
      assert.deepEqual(
        run('release-notes.mts', ['CHANGELOG.md'], {
          cwd: folder,
          environment: { VERSION: '4.1.14' },
        }),
        {
          status: 1,
          stdout: '',
          stderr: 'CHANGELOG.md has no entries for 4.1.14.\n',
        },
      );
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('release-source prints the pull request and branch the tagged commit merged', () => {
    const sha = 'a'.repeat(40);
    const ran = run('release-source.mts', [], {
      cwd: ANYWHERE,
      environment: {
        VERSION: '4.1.13',
        SHA: sha,
        PULLS: `[{"number":9,"merged":true,"mergeCommit":"${sha}","base":"main"}]`,
      },
    });

    assert.deepEqual(ran, {
      status: 0,
      stdout: 'pull=9\nbranch=main\n',
      stderr: '',
    });
  });

  it('release-source fails, and says why, for a commit that is not such a merge', () => {
    const ran = run('release-source.mts', [], {
      cwd: ANYWHERE,
      environment: { VERSION: '4.1.13', SHA: 'a'.repeat(40), PULLS: '[]' },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(
      ran.stderr,
      /is not the merge commit of a pull request into main or main_v4/u,
    );
  });

  it('release-source fails, and says why, without SHA', () => {
    const ran = run('release-source.mts', [], {
      cwd: ANYWHERE,
      environment: { VERSION: '4.1.13', PULLS: '[]' },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(
      ran.stderr,
      /^VERSION, SHA or PULLS is not valid:\n {2}SHA: /u,
    );
  });

  it('release-order fails when PUBLISHED is not JSON', () => {
    const ran = run('release-order.mts', [], {
      cwd: ANYWHERE,
      environment: {
        VERSION: '4.1.13',
        PUBLISHED: 'npm error',
      },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(ran.stderr, /JSON/u);
  });

  it('release-order fails, and says why, when PUBLISHED is not a list of versions', () => {
    const ran = run('release-order.mts', [], {
      cwd: ANYWHERE,
      environment: {
        VERSION: '4.1.13',
        PUBLISHED: '"4.1.12"',
      },
    });

    assert.equal(ran.status, 1);
    assert.equal(ran.stdout, '');
    assert.match(ran.stderr, /^PUBLISHED is not a list of versions:\n /u);
  });

  it('change-scope prints the scope that BODY declares', () => {
    const ran = run('change-scope.mts', [], {
      cwd: ANYWHERE,
      environment: { BODY: 'A change.\n\nchange_scope: minor\n' },
    });

    assert.deepEqual(ran, { status: 0, stdout: 'minor\n', stderr: '' });
  });

  it('change-scope prints DEFAULT_SCOPE when there is no description', () => {
    const ran = run('change-scope.mts', [], {
      cwd: ANYWHERE,
      environment: { DEFAULT_SCOPE: 'revision' },
    });

    assert.deepEqual(ran, { status: 0, stdout: 'revision\n', stderr: '' });
  });

  it('change-scope fails, and says what to add, when no scope is declared', () => {
    const ran = run('change-scope.mts', [], { cwd: ANYWHERE, environment: {} });

    assert.deepEqual(ran, {
      status: 1,
      stdout: '',
      stderr:
        'change_scope: missing. Add one line to the description: ' +
        '"change_scope: revision", "change_scope: minor" or "change_scope: major".\n',
    });
  });

  it('change-scope refuses a description that is longer than a description can be', () => {
    const ran = run('change-scope.mts', [], {
      cwd: ANYWHERE,
      environment: { BODY: 'a'.repeat(100_001) },
    });

    assert.deepEqual(ran, {
      status: 1,
      stdout: '',
      stderr:
        'BODY or DEFAULT_SCOPE is not valid:\n' +
        '  BODY: Too big: expected string to have <=100000 characters\n',
    });
  });

  it('set-version fails, and says how it is used, without a scope', () => {
    const ran = run('set-version.mts', [], { cwd: ANYWHERE, environment: {} });

    assert.deepEqual(ran, {
      status: 1,
      stdout: '',
      stderr:
        'set-version: usage: set-version.mts [--preview] <revision|minor|major>\n',
    });
  });

  it('pack-files passes when the package holds what package.json allows and names', () => {
    const ran = run('pack-files.mts', [], {
      cwd: ANYWHERE,
      environment: {
        MANIFEST: '{"name":"x","files":["dist"],"main":"dist/index.js"}',
        PACKED: 'package/package.json\npackage/dist/index.js\n',
      },
    });

    assert.deepEqual(ran, { status: 0, stdout: '', stderr: '' });
  });

  it('pack-files reads exports with conditions inside import and require', () => {
    const ran = run('pack-files.mts', [], {
      cwd: ANYWHERE,
      environment: {
        MANIFEST:
          '{"files":["dist"],"exports":{".":{"import":{"default":"./dist/index.mjs"},"require":{"default":"./dist/index.js"}}}}',
        PACKED: 'package/package.json\npackage/dist/index.js\n',
      },
    });

    assert.deepEqual(ran, {
      status: 1,
      stdout: '',
      stderr:
        'dist/index.mjs is named in package.json, but it is not in the package.\n',
    });
  });

  it('pack-files fails, and names each problem, when it does not', () => {
    const ran = run('pack-files.mts', [], {
      cwd: ANYWHERE,
      environment: {
        MANIFEST: '{"files":["dist"],"main":"dist/index.js"}',
        PACKED: 'package/package.json\npackage/notes.txt\n',
      },
    });

    assert.deepEqual(ran, {
      status: 1,
      stdout: '',
      stderr:
        'notes.txt is in the package, but "files" in package.json does not allow it.\n' +
        'dist is in "files" in package.json, but nothing in the package matches it.\n' +
        'dist/index.js is named in package.json, but it is not in the package.\n',
    });
  });

  it('pack-files fails, and says why, when MANIFEST has no files', () => {
    const ran = run('pack-files.mts', [], {
      cwd: ANYWHERE,
      environment: {
        MANIFEST: '{"main":"index.js"}',
        PACKED: 'package/index.js',
      },
    });

    assert.equal(ran.status, 1);
    assert.match(
      ran.stderr,
      /^MANIFEST is not a package.json with "files":\n /u,
    );
  });
});

describe('a release script that reads a repository, run as a command', () => {
  let repo = '';

  beforeEach(() => {
    repo = makeRepo('1.2.3');
  });

  afterEach(() => {
    removeRepo(repo);
  });

  it('set-version --preview prints the version a merge now would get', () => {
    const ran = run('set-version.mts', ['--preview', 'minor'], {
      cwd: repo,
      environment: { BASE_REF: 'main', BODY: '## Change log\n- Fixed: a.' },
    });

    assert.deepEqual(ran, {
      status: 0,
      stdout: 'version: 1.3.0\n',
      stderr: '',
    });
  });
});
