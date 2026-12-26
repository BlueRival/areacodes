// A real run of the packed package, loaded with require. run-package.sh copies this file into
// .real, next to node_modules/areacodes, and runs it on each version of Node.js.
'use strict';

const assert = require('node:assert/strict');
const areaCodes = require('areacodes');

async function main() {
  const [record] = await areaCodes.lookup('+1 (303) 555-1234');
  assert.equal(record?.region, 'CO');
  assert.ok((await areaCodes.find({})).length > 15_000);
  const close = await areaCodes.nearest(
    { latitude: 39.74, longitude: -104.99 },
    { limit: 1 },
  );
  assert.equal(close.length, 1);
  await assert.rejects(
    areaCodes.lookup('555-1234'),
    areaCodes.InvalidInputError,
  );
  console.log('require: ok');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
