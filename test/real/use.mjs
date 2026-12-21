// A real run of the packed package, loaded with import. run-package.sh copies this file into
// .real, next to node_modules/areacodes, and runs it on each version of Node.js.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as areaCodes from 'areacodes';

const record = await areaCodes.lookup('303.555.1234');
assert.equal(record?.region, 'CO');
assert.equal(
  (await areaCodes.find({ type: 'toll-free' })).every(
    item => item.type === 'toll-free',
  ),
  true,
);
await assert.rejects(
  areaCodes.nearest({ latitude: 91, longitude: 0 }),
  areaCodes.InvalidInputError,
);
// One package for both: the error class from import is the one from require.
assert.equal(
  areaCodes.InvalidInputError,
  createRequire(import.meta.url)('areacodes').InvalidInputError,
);
console.log('import: ok');
