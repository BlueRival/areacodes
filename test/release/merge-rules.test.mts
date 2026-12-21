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

const PASSED: readonly Check[] = [
  { name: 'Test (Node 26)', bucket: 'pass' },
  { name: 'Version', bucket: 'pass' },
  { name: 'Real run / Pack', bucket: 'skipping' },
];

function now(changes: Partial<PullRequestNow>): PullRequestNow {
  return { state: 'OPEN', head: TIP, turn: 1, checks: PASSED, ...changes };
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
      { name: 'Test (Node 22)', bucket: 'fail' },
      { name: 'CodeQL', bucket: 'fail' },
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
        mergeTurn(TIP, now({ checks: [...PASSED, { name: 'CI', bucket }] })),
        { action: 'wait', reason: 'waiting for 1 required check' },
      );
    }
  });

  it('counts the checks it waits for', () => {
    const checks: readonly Check[] = [
      { name: 'CI', bucket: 'pending' },
      { name: 'Rules', bucket: 'pending' },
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
});
