// What one turn of the queue's merge loop does, from what GitHub shows of the pull request.
// The queue has just pushed its commit, the tip, to the branch. For a short time after a
// push GitHub can still show the head from before it, so a head other than the tip means
// "wait" for MAX_LAG_TURNS turns, and only then "moved". The merge itself names the tip, so a
// wait can never merge another commit.
//
// A check that failed before this admission is a result of an earlier one: when the queue had
// nothing new to push, no check starts, and GitHub still shows the old failure. Its workflow
// run is run again, once, and the new result counts.

/** How `gh pr checks --json bucket` sorts a check. */
export type Bucket = 'pass' | 'fail' | 'pending' | 'skipping' | 'cancel';

/** A required check of the pull request. */
export interface Check {
  readonly name: string;
  readonly bucket: Bucket;
  /** When it started, as an ISO 8601 time. */
  readonly startedAt: string;
  /** The page of the check. For a job of a workflow run it names the run. */
  readonly link: string;
}

/** What GitHub shows of the pull request on this turn. The first turn is 1. */
export interface PullRequestNow {
  readonly state: 'OPEN' | 'MERGED' | 'CLOSED';
  readonly head: string;
  readonly turn: number;
  readonly checks: readonly Check[];
  /** When this admission began, before the queue pushed, as an ISO 8601 time. */
  readonly since: string;
  /** Whether the queue ran the old failures again in this admission. */
  readonly reran: boolean;
}

export interface MergeTurn {
  readonly action:
    'merged' | 'closed' | 'moved' | 'failed' | 'rerun' | 'merge' | 'wait';
  /** Why, in words. For rerun: the ids of the workflow runs, with a space between them. */
  readonly reason: string;
}

/** Turns, of twenty seconds each, that GitHub gets to show the queue's commit as the head. */
export const MAX_LAG_TURNS = 6;

const RUN_LINK = /\/actions\/runs\/(\d+)(?:\/|$)/u;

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

// The id of the workflow run a check belongs to. A check of an app, or a status, has none.
function runOf(check: Check): string | undefined {
  return RUN_LINK.exec(check.link)?.[1];
}

// The failures that end the admission: each one from this admission, and each older one the
// queue cannot run again.
function finalFailures(
  now: PullRequestNow,
  failed: readonly Check[],
): readonly Check[] {
  const since = Date.parse(now.since);
  return failed.filter(
    check =>
      !(Date.parse(check.startedAt) < since) || runOf(check) === undefined,
  );
}

function waitFor(checks: readonly Check[]): MergeTurn {
  return {
    action: 'wait',
    reason: `waiting for ${String(checks.length)} required check${checks.length === 1 ? '' : 's'}`,
  };
}

// Failures from before this admission. GitHub refuses to run a run again while it still goes
// on, so the pending checks end first.
function fromOldFailures(
  now: PullRequestNow,
  failed: readonly Check[],
): MergeTurn {
  const pending = now.checks.filter(check => check.bucket === 'pending');
  if (now.reran || pending.length > 0) {
    return waitFor(now.reran ? [...failed, ...pending] : pending);
  }
  return { action: 'rerun', reason: [...new Set(failed.map(runOf))].join(' ') };
}

// The head is the tip: the checks decide.
function fromChecks(now: PullRequestNow): MergeTurn {
  const failed = now.checks.filter(check => check.bucket === 'fail');
  const final = finalFailures(now, failed);
  if (final.length > 0) {
    return {
      action: 'failed',
      reason: `required checks failed: ${final.map(check => check.name).join(', ')}`,
    };
  }
  if (failed.length > 0) {
    return fromOldFailures(now, failed);
  }
  if (now.checks.length === 0) {
    return { action: 'wait', reason: 'no required check has reported yet' };
  }
  const unfinished = now.checks.filter(
    check => check.bucket !== 'pass' && check.bucket !== 'skipping',
  );
  return unfinished.length === 0
    ? { action: 'merge', reason: 'every required check passed' }
    : waitFor(unfinished);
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
  return now.head === tip ? fromChecks(now) : otherHead(tip, now);
}
