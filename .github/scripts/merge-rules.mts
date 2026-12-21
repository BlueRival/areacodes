// What one turn of the queue's merge loop does, from what GitHub shows of the pull request.
// The queue has just pushed its commit, the tip, to the branch. For a short time after a
// push GitHub can still show the head from before it, so a head other than the tip means
// "wait" for MAX_LAG_TURNS turns, and only then "moved". The merge itself names the tip, so a
// wait can never merge another commit.

/** How `gh pr checks --json bucket` sorts a check. */
export type Bucket = 'pass' | 'fail' | 'pending' | 'skipping' | 'cancel';

/** A required check of the pull request. */
export interface Check {
  readonly name: string;
  readonly bucket: Bucket;
}

/** What GitHub shows of the pull request on this turn. The first turn is 1. */
export interface PullRequestNow {
  readonly state: 'OPEN' | 'MERGED' | 'CLOSED';
  readonly head: string;
  readonly turn: number;
  readonly checks: readonly Check[];
}

export interface MergeTurn {
  readonly action: 'merged' | 'closed' | 'moved' | 'failed' | 'merge' | 'wait';
  readonly reason: string;
}

/** Turns, of twenty seconds each, that GitHub gets to show the queue's commit as the head. */
export const MAX_LAG_TURNS = 6;

// A head other than the tip: GitHub has not caught up yet, or the branch moved.
function otherHead(tip: string, now: PullRequestNow): MergeTurn {
  return now.turn <= MAX_LAG_TURNS
    ? {
        action: 'wait',
        reason: `GitHub does not show the queue's commit ${tip} as the head yet`,
      }
    : {
        action: 'moved',
        reason: `the head is ${now.head}, not the queue's commit ${tip}: it needs a new approval`,
      };
}

// The head is the tip: the checks decide.
function fromChecks(checks: readonly Check[]): MergeTurn {
  const failed = checks.filter(check => check.bucket === 'fail');
  if (failed.length > 0) {
    return {
      action: 'failed',
      reason: `required checks failed: ${failed.map(check => check.name).join(', ')}`,
    };
  }
  if (checks.length === 0) {
    return { action: 'wait', reason: 'no required check has reported yet' };
  }
  const unfinished = checks.filter(
    check => check.bucket !== 'pass' && check.bucket !== 'skipping',
  );
  return unfinished.length === 0
    ? { action: 'merge', reason: 'every required check passed' }
    : {
        action: 'wait',
        reason: `waiting for ${String(unfinished.length)} required check${unfinished.length === 1 ? '' : 's'}`,
      };
}

/** What this turn of the merge loop does, for the queue's commit `tip`. */
export function mergeTurn(tip: string, now: PullRequestNow): MergeTurn {
  if (now.state === 'MERGED') {
    return { action: 'merged', reason: 'the pull request is merged' };
  }
  if (now.state === 'CLOSED') {
    return {
      action: 'closed',
      reason: 'the pull request was closed without a merge',
    };
  }
  return now.head === tip ? fromChecks(now.checks) : otherHead(tip, now);
}
