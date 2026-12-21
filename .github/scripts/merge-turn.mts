// Prints what one turn of the release queue's merge loop does: "<action>: <why>", where the
// action is merged, closed, moved, failed, merge or wait. TIP is the queue's commit, TURN the
// number of this turn (the first is 1), NOW what `gh pr view --json state,headRefOid`
// printed, and CHECKS what `gh pr checks --required --json name,bucket` printed.

import { z } from 'zod';
import { mergeTurn } from './merge-rules.mts';
import { parseWith } from './parse.mts';

const MAX_TEXT = 1000;
const MAX_CHECKS = 256;
const MAX_INPUT = 1_000_000;

const environmentSchema = z.object({
  TIP: z.string().regex(/^[0-9a-f]{40}$/u),
  TURN: z.coerce.number().int().min(1),
  NOW: z.string().max(MAX_INPUT),
  CHECKS: z.string().max(MAX_INPUT),
});

const pullRequestSchema = z.object({
  state: z.enum(['OPEN', 'MERGED', 'CLOSED']),
  headRefOid: z.string().max(MAX_TEXT),
});

const checksSchema = z
  .array(
    z.object({
      name: z.string().max(MAX_TEXT),
      bucket: z.enum(['pass', 'fail', 'pending', 'skipping', 'cancel']),
    }),
  )
  .max(MAX_CHECKS);

try {
  const input = parseWith(
    environmentSchema,
    // Only these variables, read by name: the rest of the environment may hold secrets.
    {
      TIP: process.env['TIP'],
      TURN: process.env['TURN'],
      NOW: process.env['NOW'],
      CHECKS: process.env['CHECKS'],
    },
    'TIP, TURN, NOW or CHECKS is not valid',
  );
  const pullRequest = parseWith(
    pullRequestSchema,
    JSON.parse(input.NOW),
    'NOW is not a pull request',
  );
  const checks = parseWith(
    checksSchema,
    JSON.parse(input.CHECKS),
    'CHECKS is not a list of checks',
  );
  const turn = mergeTurn(input.TIP, {
    state: pullRequest.state,
    head: pullRequest.headRefOid,
    turn: input.TURN,
    checks,
  });
  console.log(`${turn.action}: ${turn.reason}`);
} catch (caught) {
  if (!(caught instanceof Error)) {
    throw caught;
  }
  console.error(caught.message);
  process.exitCode = 1;
}
