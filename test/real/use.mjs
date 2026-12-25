// A real run of the packed package, loaded with import. run-package.sh copies this file into
// .real, next to node_modules/areacodes, and runs it on each version of Node.js.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as areaCodes from 'areacodes';
import areaCodesDefault from 'areacodes';

const [record] = await areaCodes.lookup('303.555.1234', { country: 'US' });
assert.equal(record?.region, 'CO');
const [london] = await areaCodes.lookup('+44 20 7946 0018');
assert.equal(london?.city, 'London');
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
// The names the README lists, and a default with the same functions as require gets.
const NAMES = ['InvalidInputError', 'all', 'find', 'get', 'lookup', 'nearest'];
assert.deepEqual(
  new Set(Object.keys(areaCodes)),
  new Set([...NAMES, 'default']),
);
const required = createRequire(import.meta.url)('areacodes');
assert.deepEqual(new Set(Object.keys(areaCodesDefault)), new Set(NAMES));
for (const name of NAMES) {
  assert.equal(areaCodesDefault[name], required[name]);
}
console.log('import: ok');
