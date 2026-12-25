// Wrong uses of areacodes that must not compile. Each ends with a comment that says so, and
// lint/must-not-compile.mts checks that the compiler reports an error on each such line and
// on no other. It is type checked, never run.

import { all, find, get, lookup, nearest, type AreaCode } from 'areacodes';

const point = { latitude: 39.74, longitude: -104.99 };

export async function wrong(): Promise<void> {
  await get(303); // does not compile: an area code is text, such as '303'
  await lookup(3035551234); // does not compile: a phone number is text
  await lookup('303-555-0100', 'US'); // does not compile: the country is an option, { country: 'US' }
  await lookup(); // does not compile: lookup needs a phone number
  await get('303', () => undefined); // does not compile: there are no callbacks, the result is a promise
  const records: readonly AreaCode[] = get('303'); // does not compile: get returns a promise, await it
  await find({ state: 'CO' }); // does not compile: the field is region, not state
  await find({ type: 'mobile' }); // does not compile: the type is geographic, non-geographic, toll-free or country
  await nearest({ lat: 39.74, lng: -104.99 }); // does not compile: a point has latitude and longitude
  await nearest(point, { limit: '5' }); // does not compile: the limit is a number
  const codes = await all();
  codes.length = 0; // does not compile: the list is read only
  const denver = await get('303');
  console.log(denver.city); // does not compile: get returns a list
  for (const record of denver) {
    record.city = 'Boulder'; // does not compile: a record is read only
  }
  const close = await nearest(point, { limit: 1 });
  console.log(close[0]?.distance, records); // does not compile: the field is distanceKm
}
