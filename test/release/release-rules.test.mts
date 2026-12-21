import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  highestVersion,
  nextVersion,
  parseManifest,
  parsePulls,
  parseScope,
  publishTag,
  readChangeLog,
  readChangeScope,
  releaseMerge,
  releaseNotes,
  releaseOrderError,
  withRelease,
} from '../../.github/scripts/release-rules.mts';

const MISSING =
  'change_scope: missing. Add one line to the description: ' +
  '"change_scope: revision", "change_scope: minor" or "change_scope: major".';

describe('readChangeScope', () => {
  it('reads each allowed value', () => {
    assert.equal(readChangeScope('change_scope: revision'), 'revision');
    assert.equal(readChangeScope('change_scope: minor'), 'minor');
    assert.equal(readChangeScope('change_scope: major'), 'major');
  });

  it('reads the line among other text, with CRLF line ends', () => {
    const body = '## What changes\r\nA fix.\r\n\r\nchange_scope: minor  \r\n';

    assert.equal(readChangeScope(body), 'minor');
  });

  it('ignores the field inside comments and code blocks', () => {
    const body = [
      '<!--',
      'change_scope: revision   a fix',
      '-->',
      '```',
      'change_scope: major',
      '```',
      'change_scope: minor',
    ].join('\n');

    assert.equal(readChangeScope(body), 'minor');
  });

  it('refuses a description without the field', () => {
    assert.throws(() => readChangeScope('A fix.'), { message: MISSING });
  });

  it('refuses the empty template line', () => {
    assert.throws(() => readChangeScope('change_scope:'), {
      message: 'change_scope: "" is not valid. Use revision, minor or major.',
    });
  });

  it('refuses an unknown value', () => {
    assert.throws(() => readChangeScope('change_scope: patch'), {
      message:
        'change_scope: "patch" is not valid. Use revision, minor or major.',
    });
  });

  it('refuses the field given twice', () => {
    const body = 'change_scope: minor\nchange_scope: revision';

    assert.throws(() => readChangeScope(body), {
      message: 'change_scope: given 2 times. Give it once.',
    });
  });

  it('uses the default only when the field is missing', () => {
    assert.equal(readChangeScope('Bump x', 'revision'), 'revision');
    assert.equal(readChangeScope('change_scope: minor', 'revision'), 'minor');
  });

  it.each([['anything'], ['']])(
    'refuses a description without the field when the default is "%s"',
    defaultScope => {
      assert.throws(() => readChangeScope('Bump x', defaultScope), {
        message: MISSING,
      });
    },
  );
});

describe('parseScope', () => {
  it.each([['revision'], ['minor'], ['major']] as const)('reads %s', scope => {
    assert.equal(parseScope(scope), scope);
  });

  it('refuses an unknown scope', () => {
    assert.throws(() => parseScope('patch'), {
      message: 'scope "patch" is not revision, minor or major',
    });
  });
});

describe('nextVersion', () => {
  it('raises the part the scope names and resets the parts after it', () => {
    assert.equal(nextVersion('3.1.4', 'revision'), '3.1.5');
    assert.equal(nextVersion('3.1.4', 'minor'), '3.2.0');
    assert.equal(nextVersion('3.1.4', 'major'), '4.0.0');
    assert.equal(nextVersion('0.9.9', 'revision'), '0.9.10');
  });

  it.each([
    ['two parts', '3.1'],
    ['four parts', '3.1.4.1'],
    ['a suffix', '3.1.4-rc.1'],
    ['a part with a zero in front', '3.01.4'],
    ['a part that is not a number', '3.x.4'],
    ['a part too large to count with', '3.1.99999999999999999999'],
    ['no text', ''],
  ])('refuses a version with %s', (_what, version) => {
    assert.throws(() => nextVersion(version, 'minor'), {
      message: `version "${version}" is not X.Y.Z`,
    });
  });
});

describe('highestVersion', () => {
  it('compares each part as a number', () => {
    assert.equal(highestVersion(['0.9.0', '0.10.0', '0.2.30']), '0.10.0');
    assert.equal(highestVersion(['1.2.9', '1.2.10', '1.2.3']), '1.2.10');
    assert.equal(highestVersion(['2.0.0', '10.0.0', '9.9.9']), '10.0.0');
  });

  it('skips anything that is not X.Y.Z and falls back to 0.0.0', () => {
    assert.equal(highestVersion(['3.1.4-rc.1', 'next', '3.1.3']), '3.1.3');
    assert.equal(highestVersion([]), '0.0.0');
  });
});

describe('parseManifest', () => {
  it('reads the version, and lets the rest pass', () => {
    const text = JSON.stringify({
      name: 'sample',
      version: '1.2.3',
      dependencies: { one: '^1.0.0' },
      devDependencies: { two: '2.0.0' },
    });

    assert.deepEqual(parseManifest(text), { version: '1.2.3' });
  });

  it('refuses a package.json without a version', () => {
    assert.throws(() => parseManifest('{}'), {
      message:
        'package.json is not valid:\n' +
        '  version: Invalid input: expected string, received undefined',
    });
  });
});

describe('publishTag', () => {
  it('is latest for a version above the latest on npm', () => {
    assert.equal(publishTag('4.1.13', '4.1.12'), 'latest');
    assert.equal(publishTag('4.2.0', '4.1.12'), 'latest');
    assert.equal(publishTag('5.0.0', '4.10.3'), 'latest');
  });

  it('is latest-<major> for a version of an older major line, so latest stays on the newest', () => {
    assert.equal(publishTag('3.2.7', '4.1.11'), 'latest-3');
    assert.equal(publishTag('9.0.1', '10.0.0'), 'latest-9');
  });

  it('throws for a version below the latest of its own major line', () => {
    assert.throws(
      () => publishTag('4.1.12', '4.1.13'),
      /^Error: 4.1.12 is below 4.1.13, the latest on npm, in the same major line\.$/u,
    );
  });

  it('throws for a version that is not X.Y.Z, or the same as the latest', () => {
    assert.throws(() => publishTag('4.1', '4.1.11'), /"4.1" is not X.Y.Z/u);
    assert.throws(
      () => publishTag('4.1.12', 'latest'),
      /"latest" is not X.Y.Z/u,
    );
    assert.throws(
      () => publishTag('4.1.11', '4.1.11'),
      /4.1.11 is already on npm/u,
    );
  });
});

describe('releaseOrderError', () => {
  const PUBLISHED = ['3.2.6', '4.1.11', '4.1.12'];

  it('is undefined for the next version of each scope', () => {
    assert.equal(releaseOrderError('4.1.13', PUBLISHED), undefined);
    assert.equal(releaseOrderError('4.2.0', PUBLISHED), undefined);
    assert.equal(releaseOrderError('5.0.0', PUBLISHED), undefined);
  });

  it('is undefined for the next version of an older major line', () => {
    assert.equal(releaseOrderError('3.2.7', PUBLISHED), undefined);
    assert.equal(releaseOrderError('3.3.0', PUBLISHED), undefined);
  });

  it('is undefined for the first version, and skips versions that are not X.Y.Z', () => {
    assert.equal(releaseOrderError('1.0.0', []), undefined);
    assert.equal(
      releaseOrderError('4.1.13', [...PUBLISHED, '4.1.13-rc.1']),
      undefined,
    );
  });

  it('says so when the version is on npm already', () => {
    assert.equal(
      releaseOrderError('4.1.12', PUBLISHED),
      '4.1.12 is already on npm.',
    );
  });

  it('names a higher version of the same major line on npm', () => {
    assert.equal(
      releaseOrderError('4.1.10', ['4.1.9', '4.1.11']),
      '4.1.10 is below 4.1.11, which is on npm already in the same major line. ' +
        'Versions reach npm in order.',
    );
  });

  it('names the versions that may follow, when one is skipped', () => {
    const skipped =
      'does not follow 4.1.12, the highest version on npm below it: the next is ' +
      '4.1.13, 4.2.0 or 5.0.0. No version is skipped: release the one before it first.';
    assert.equal(releaseOrderError('4.1.14', PUBLISHED), `4.1.14 ${skipped}`);
    assert.equal(releaseOrderError('6.0.0', PUBLISHED), `6.0.0 ${skipped}`);
  });

  it('throws for a version that is not X.Y.Z', () => {
    assert.throws(
      () => releaseOrderError('4.1', PUBLISHED),
      /"4.1" is not X.Y.Z/u,
    );
  });
});

const NO_LOG =
  'Change log: missing. Add a section "## Change log" to the description, with one list ' +
  'item for each thing a user would notice, or one item that starts with "Internal:".';

describe('readChangeLog', () => {
  it('reads the list items of the section, up to the next heading', () => {
    const body = [
      '## What changes',
      '- not an entry',
      '## Change log',
      '',
      '- Fixed: a get that never ended.',
      '* Added: `validate`.',
      '',
      '## Change scope',
      '- not an entry either',
    ].join('\r\n');

    assert.deepEqual(readChangeLog(body), [
      'Fixed: a get that never ended.',
      'Added: `validate`.',
    ]);
  });

  it('joins the lines of an entry that is written over several lines', () => {
    const body = '## Change log\n- One entry\n  on two lines.\n- Another.';

    assert.deepEqual(readChangeLog(body), [
      'One entry on two lines.',
      'Another.',
    ]);
  });

  it('ignores comments and code blocks in the section', () => {
    const body = [
      '## Change log',
      '<!-- - an entry of the template -->',
      '```',
      '- an example',
      '```',
      '- Internal: nothing for users.',
    ].join('\n');

    assert.deepEqual(readChangeLog(body), ['Internal: nothing for users.']);
  });

  it.each([
    ['without the section', '## What changes\n- A fix.'],
    ['with an empty section', '## Change log\n\n## Change scope'],
    ['with only an empty item', '## Change log\n- \n'],
  ])('refuses a description %s', (_what, body) => {
    assert.throws(() => readChangeLog(body), { message: NO_LOG });
  });

  it('refuses text in the section that is not a list item', () => {
    assert.throws(() => readChangeLog('## Change log\nFixed a bug.'), {
      message:
        'Change log: every entry is a list item. Start each one with "- ".',
    });
  });

  it('takes the default entry only when the section is missing', () => {
    assert.deepEqual(readChangeLog('No section.', ' Internal: an update. '), [
      'Internal: an update.',
    ]);
    assert.deepEqual(readChangeLog('## Change log\n- Mine.', 'Internal: x'), [
      'Mine.',
    ]);
    assert.throws(() => readChangeLog('## Change log\n', 'Internal: x'), {
      message: NO_LOG,
    });
    assert.throws(() => readChangeLog('No section.', '  '), {
      message: NO_LOG,
    });
  });
});

describe('withRelease', () => {
  const release = {
    version: '1.3.0',
    date: '2026-01-02',
    entries: ['Added: a.', 'Fixed: b.'],
  };
  const section = '## 1.3.0 - 2026-01-02\n\n- Added: a.\n- Fixed: b.';
  const older = '## 1.2.3 - 2025-12-01\n\n- Fixed: c.\n\n## 1.2.2 - 2025-11-01';

  it('starts a text that has nothing yet', () => {
    assert.equal(withRelease('', release), `${section}\n`);
  });

  it('puts the release under the title and above the older releases', () => {
    assert.equal(
      withRelease(`# Change log\n\n${older}\n`, release),
      `# Change log\n\n${section}\n\n${older}\n`,
    );
  });

  it('puts the release first in a text that starts with a release', () => {
    assert.equal(
      withRelease(`${older}\n`, release),
      `${section}\n\n${older}\n`,
    );
  });

  it('replaces the newest release when it has the same version', () => {
    const before = `# Change log\n\n## 1.3.0 - 2026-01-01\n\n- Old text.\n\n${older}\n`;

    assert.equal(
      withRelease(before, release),
      `# Change log\n\n${section}\n\n${older}\n`,
    );
    assert.equal(
      withRelease(withRelease(before, release), release),
      withRelease(before, release),
    );
  });

  it('replaces a same version that is the only release', () => {
    assert.equal(
      withRelease('## 1.3.0 - 2026-01-01\n\n- Old text.\n', release),
      `${section}\n`,
    );
  });
});

function pull(merged: boolean, sha: string, base: string, number = 7): string {
  return JSON.stringify({ number, merged, mergeCommit: sha, base });
}

function pulls(...items: readonly string[]): ReturnType<typeof parsePulls> {
  return parsePulls(`[${items.join(',')}]`);
}

describe('releaseMerge', () => {
  const SHA = 'a'.repeat(40);
  const OTHER = 'b'.repeat(40);

  it('is the pull request whose merge commit is the commit, into main', () => {
    assert.deepEqual(
      releaseMerge(
        SHA,
        '4.1.13',
        pulls(pull(true, OTHER, 'main', 6), pull(true, SHA, 'main', 9)),
      ),
      { pull: 9, branch: 'main' },
    );
  });

  it("is the line branch for a merge into the branch of the version's major", () => {
    assert.deepEqual(
      releaseMerge(SHA, '3.2.7', pulls(pull(true, SHA, 'main_v3'))),
      { pull: 7, branch: 'main_v3' },
    );
  });

  it('throws for a commit that no merged pull request made', () => {
    const refused =
      /^Error: a{40} is not the merge commit of a pull request into main or main_v4\. Only those merges are released\.$/u;
    assert.throws(() => releaseMerge(SHA, '4.1.13', pulls()), refused);
    assert.throws(
      () => releaseMerge(SHA, '4.1.13', pulls(pull(false, SHA, 'main'))),
      refused,
    );
    assert.throws(
      () => releaseMerge(SHA, '4.1.13', pulls(pull(true, OTHER, 'main'))),
      refused,
    );
  });

  it('throws for a merge into another branch, or into the line branch of another major', () => {
    assert.throws(
      () => releaseMerge(SHA, '4.1.13', pulls(pull(true, SHA, 'develop'))),
      /main_v4/u,
    );
    assert.throws(
      () => releaseMerge(SHA, '3.2.7', pulls(pull(true, SHA, 'main_v2'))),
      /main_v3/u,
    );
  });

  it('refuses a list that is not pull requests', () => {
    assert.throws(
      () => parsePulls('[{"number":7,"merged":true}]'),
      /^Error: PULLS is not a list of pull requests:\n /u,
    );
    assert.throws(() => parsePulls('not json'), /JSON/u);
  });
});

describe('releaseNotes', () => {
  const changeLog = [
    '# Change log',
    '',
    '## 1.3.0 - 2026-01-02',
    '',
    '- Added: a.',
    '- Fixed: b.',
    '',
    '## 1.2.3 - 2025-12-01',
    '',
    '- Fixed: c.',
    '',
    '## 1.2.2 - 2025-11-01',
    '',
    '- Internal: d.',
    '',
  ].join('\n');

  it('cuts the entries of the first version', () => {
    assert.equal(
      releaseNotes(changeLog, '1.3.0'),
      '- Added: a.\n- Fixed: b.\n',
    );
  });

  it('cuts the entries of a version in the middle', () => {
    assert.equal(releaseNotes(changeLog, '1.2.3'), '- Fixed: c.\n');
  });

  it('cuts the entries of the last version', () => {
    assert.equal(releaseNotes(changeLog, '1.2.2'), '- Internal: d.\n');
  });

  it('refuses a version the change log does not hold', () => {
    assert.throws(
      () => releaseNotes(changeLog, '1.2.4'),
      /^Error: CHANGELOG.md has no entries for 1\.2\.4\.$/u,
    );
  });

  it('refuses a version whose section has no entries', () => {
    assert.throws(
      () =>
        releaseNotes(
          '## 1.0.0 - 2026-01-01\n\n## 0.9.0 - 2025-01-01\n',
          '1.0.0',
        ),
      /^Error: CHANGELOG.md has no entries for 1\.0\.0\.$/u,
    );
  });

  it('does not take a version for another that starts the same', () => {
    assert.throws(
      () => releaseNotes(changeLog, '1.2'),
      /^Error: CHANGELOG.md has no entries for 1\.2\.$/u,
    );
  });
});
