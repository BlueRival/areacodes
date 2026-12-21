// Prints the change log entries of one version, for its GitHub release. VERSION is the
// version, and the one argument is the path of the change log. Fails when the change log has
// no entries for the version.

import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { parseWith } from './parse.mts';
import { releaseNotes } from './release-rules.mts';

const MAX_VERSION_LENGTH = 100;

const inputSchema = z.object({
  VERSION: z.string().min(1).max(MAX_VERSION_LENGTH),
  FILE: z.string().min(1),
});

try {
  const input = parseWith(
    inputSchema,
    // Only this variable, read by name: the rest of the environment may hold secrets.
    { VERSION: process.env['VERSION'], FILE: process.argv[2] },
    'VERSION or the path of the change log is not valid',
  );
  process.stdout.write(
    releaseNotes(readFileSync(input.FILE, 'utf8'), input.VERSION),
  );
} catch (caught) {
  if (!(caught instanceof Error)) {
    throw caught;
  }
  console.error(caught.message);
  process.exitCode = 1;
}
