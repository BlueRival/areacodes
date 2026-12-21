// Prints `pull=<number>` and `branch=<name>` of the pull request whose merge commit is the
// tagged commit, one a line, as GitHub Actions reads step outputs. Fails unless that pull
// request merged into main, or into main_v<major> of the version: only such a merge is
// released. VERSION is the version of the release, SHA the tagged commit,
// and PULLS the pull requests of that commit as GitHub lists them
// (GET /repos/{owner}/{repo}/commits/{sha}/pulls), each as
// {number, merged, mergeCommit, base}.

import { z } from 'zod';
import { parseWith } from './parse.mts';
import { parsePulls, releaseMerge } from './release-rules.mts';

const MAX_VERSION_LENGTH = 100;
const MAX_SHA_LENGTH = 64;
const MAX_LIST_LENGTH = 10_000_000;

const environmentSchema = z.object({
  VERSION: z.string().max(MAX_VERSION_LENGTH),
  SHA: z.string().max(MAX_SHA_LENGTH),
  PULLS: z.string().max(MAX_LIST_LENGTH),
});

try {
  const input = parseWith(
    environmentSchema,
    // Only these variables, read by name: the rest of the environment may hold secrets.
    {
      VERSION: process.env['VERSION'],
      SHA: process.env['SHA'],
      PULLS: process.env['PULLS'],
    },
    'VERSION, SHA or PULLS is not valid',
  );
  const merge = releaseMerge(input.SHA, input.VERSION, parsePulls(input.PULLS));
  console.log(`pull=${String(merge.pull)}\nbranch=${merge.branch}`);
} catch (caught) {
  if (!(caught instanceof Error)) {
    throw caught;
  }
  console.error(caught.message);
  process.exitCode = 1;
}
