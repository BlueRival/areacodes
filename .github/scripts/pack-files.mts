// Fails when the packed package holds a file that "files" in package.json does not allow,
// when an entry of "files" matches nothing in it, or when a file package.json names is not in
// it. MANIFEST is package.json, PACKED the paths in the package, one per line, as
// `tar -tzf <package>.tgz` prints them.

import { z } from 'zod';
import { parseWith } from './parse.mts';
import { packProblems } from './pack-rules.mts';

const MAX_LENGTH = 1_000_000;
const paths = z.record(z.string(), z.string());
// "import" and "require" may hold conditions of their own, one level deep.
const conditions = z.record(z.string(), z.union([z.string(), paths]));

const environmentSchema = z.object({
  MANIFEST: z.string().max(MAX_LENGTH),
  PACKED: z.string().max(MAX_LENGTH),
});

const manifestSchema = z.object({
  files: z.array(z.string()),
  main: z.string().optional(),
  types: z.string().optional(),
  bin: z.union([z.string(), paths]).optional(),
  exports: z.record(z.string(), z.union([z.string(), conditions])).optional(),
});

try {
  const input = parseWith(
    environmentSchema,
    // Only these variables, read by name: the rest of the environment may hold secrets.
    { MANIFEST: process.env['MANIFEST'], PACKED: process.env['PACKED'] },
    'MANIFEST or PACKED is not valid',
  );
  const manifest = parseWith(
    manifestSchema,
    JSON.parse(input.MANIFEST),
    'MANIFEST is not a package.json with "files"',
  );
  // npm puts every file of the package in the folder "package".
  const packed = input.PACKED.split('\n')
    .filter(line => line.startsWith('package/') && !line.endsWith('/'))
    .map(line => line.slice('package/'.length));
  const problems = packProblems(manifest, packed);
  if (problems.length > 0) {
    throw new Error(problems.join('\n'));
  }
} catch (caught) {
  if (!(caught instanceof Error)) {
    throw caught;
  }
  console.error(caught.message);
  process.exitCode = 1;
}
