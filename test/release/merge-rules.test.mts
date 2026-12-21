import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  MAX_LAG_TURNS,
  mergeTurn,
  type Bucket,
  type Check,
  type PullRequestNow,
} from '../../.github/scripts/merge-rules.mts';

const TIP = 'e7746d7f4bcf63ac64246a9d6a16b1492bfa16a3';
const OLD = '237b15256f405ec7dd70e3df05bd25b2798d1be2';

const SINCE = '2026-12-21T18:00:00Z';
const BEFORE = '2026-12-21T17:00:00Z';
const AFTER = '2026-12-21T18:05:00Z';

// A check of workflow run 111 that started in this admission, unless `changes` says otherwise.
function check(
  name: string,
  bucket: Bucket,
  changes: Partial<Check> = {},
): Check {
  return {
    name,
    bucket,
    startedAt: AFTER,
    link: 'https://github.com/o/r/actions/runs/111/job/9',
    ...changes,
  };
}

const PASSED: readonly Check[] = [
  check('Test (Node 26)', 'pass'),
  check('Version', 'pass'),
  check('Real run / Pack', 'skipping'),
];

function now(changes: Partial<PullRequestNow>): PullRequestNow {
  return {
    state: 'OPEN',
    head: TIP,
    turn: 1,
    checks: PASSED,
    since: SINCE,
    reran: false,
    ...changes,
  };
}

describe('mergeTurn', () => {
  it('ends when the pull request is merged', () => {
    assert.deepEqual(mergeTurn(TIP, now({ state: 'MERGED' })), {
      action: 'merged',
      reason: 'the pull request is merged',
    });
  });

  it('ends when the pull request is closed', () => {
    assert.deepEqual(mergeTurn(TIP, now({ state: 'CLOSED' })), {
      action: 'closed',
      reason: 'the pull request was closed without a merge',
    });
  });

  it('waits while GitHub still shows the head from before the queue pushed', () => {
    for (let turn = 1; turn <= MAX_LAG_TURNS; turn += 1) {
      assert.deepEqual(mergeTurn(TIP, now({ head: OLD, turn })), {
        action: 'wait',
        reason: `GitHub does not show the queue's commit ${TIP} as the head yet`,
      });
    }
  });

  it('stops as moved when the head is still another commit after the wait', () => {
    assert.deepEqual(
      mergeTurn(TIP, now({ head: OLD, turn: MAX_LAG_TURNS + 1 })),
      {
        action: 'moved',
        reason: `the head is ${OLD}, not the queue's commit ${TIP}: it needs a new approval`,
      },
    );
  });

  it('waits two minutes at most for GitHub, at twenty seconds a turn', () => {
    assert.equal(MAX_LAG_TURNS, 6);
  });

  it('fails when a required check failed, and names each one', () => {
    const checks: readonly Check[] = [
      ...PASSED,
      check('Test (Node 22)', 'fail'),
      check('CodeQL', 'fail'),
    ];
    assert.deepEqual(mergeTurn(TIP, now({ checks })), {
      action: 'failed',
      reason: 'required checks failed: Test (Node 22), CodeQL',
    });
  });

  it('merges when every required check passed or was skipped', () => {
    assert.deepEqual(mergeTurn(TIP, now({})), {
      action: 'merge',
      reason: 'every required check passed',
    });
  });

  it('waits while a check is pending or cancelled, since a cancelled one may run again', () => {
    const unfinished: readonly Bucket[] = ['pending', 'cancel'];
    for (const bucket of unfinished) {
      assert.deepEqual(
        mergeTurn(TIP, now({ checks: [...PASSED, check('CI', bucket)] })),
        { action: 'wait', reason: 'waiting for 1 required check' },
      );
    }
  });

  it('counts the checks it waits for', () => {
    const checks: readonly Check[] = [
      check('CI', 'pending'),
      check('Rules', 'pending'),
    ];
    assert.deepEqual(mergeTurn(TIP, now({ checks })), {
      action: 'wait',
      reason: 'waiting for 2 required checks',
    });
  });

  it('waits when no check has reported yet', () => {
    assert.deepEqual(mergeTurn(TIP, now({ checks: [] })), {
      action: 'wait',
      reason: 'no required check has reported yet',
    });
  });

  it('runs again each workflow run with a check that failed before this admission', () => {
    const checks: readonly Check[] = [
      ...PASSED,
      check('Test (Node 22)', 'fail', { startedAt: BEFORE }),
      check('Test (Node 24)', 'fail', { startedAt: BEFORE }),
      check('CodeQL', 'fail', {
        startedAt: BEFORE,
        link: 'https://github.com/o/r/actions/runs/222/job/8',
      }),
    ];
    assert.deepEqual(mergeTurn(TIP, now({ checks })), {
      action: 'rerun',
      reason: '111 222',
    });
  });

  it('lets the pending checks end before it runs a run again', () => {
    const checks: readonly Check[] = [
      check('Test (Node 22)', 'fail', { startedAt: BEFORE }),
      check('Test (Node 24)', 'pending', { startedAt: BEFORE }),
    ];
    assert.deepEqual(mergeTurn(TIP, now({ checks })), {
      action: 'wait',
      reason: 'waiting for 1 required check',
    });
  });

  it('waits for the new result once the runs were started again', () => {
    const checks: readonly Check[] = [
      ...PASSED,
      check('CI', 'fail', { startedAt: BEFORE }),
    ];
    assert.deepEqual(mergeTurn(TIP, now({ checks, reran: true })), {
      action: 'wait',
      reason: 'waiting for 1 required check',
    });
  });

  it('fails on a failure of this admission, also while an old one runs again', () => {
    const checks: readonly Check[] = [
      check('CI', 'fail', { startedAt: BEFORE }),
      check('CodeQL', 'fail', { startedAt: SINCE }),
    ];
    for (const reran of [false, true]) {
      assert.deepEqual(mergeTurn(TIP, now({ checks, reran })), {
        action: 'failed',
        reason: 'required checks failed: CodeQL',
      });
    }
  });

  it('fails on an old failure that is not a workflow run', () => {
    const checks: readonly Check[] = [
      check('Scanner', 'fail', {
        startedAt: BEFORE,
        link: 'https://github.com/o/r/runs/5',
      }),
    ];
    assert.deepEqual(mergeTurn(TIP, now({ checks })), {
      action: 'failed',
      reason: 'required checks failed: Scanner',
    });
  });
});
