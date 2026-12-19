// Fails when this release may not be published now: its version is on npm, a higher version
// of its major line is, or it does not follow the highest version on npm below it. So
// versions reach npm in order and none is skipped. VERSION is the version of this release,
// and PUBLISHED the versions on npm, as `npm view <package> versions --json` prints them.

import { z } from 'zod';
import { parseWith } from './parse.mts';
import { releaseOrderError } from './release-rules.mts';

const MAX_VERSION_LENGTH = 100;
const MAX_LIST_LENGTH = 1_000_000;

const environmentSchema = z.object({
  VERSION: z.string().max(MAX_VERSION_LENGTH),
  PUBLISHED: z.string().max(MAX_LIST_LENGTH),
});

try {
  const input = parseWith(
    environmentSchema,
    // Only these variables, read by name: the rest of the environment may hold secrets.
    { VERSION: process.env['VERSION'], PUBLISHED: process.env['PUBLISHED'] },
    'VERSION or PUBLISHED is not valid',
  );
  const published = parseWith(
    z.array(z.string()),
    JSON.parse(input.PUBLISHED),
    'PUBLISHED is not a list of versions',
  );
  const error = releaseOrderError(input.VERSION, published);
  if (error !== undefined) {
    throw new Error(error);
  }
} catch (caught) {
  if (!(caught instanceof Error)) {
    throw caught;
  }
  console.error(caught.message);
  process.exitCode = 1;
}
