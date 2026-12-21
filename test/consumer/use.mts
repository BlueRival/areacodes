// A user's file that loads areacodes with import. It is type checked, never run.

import areaCodes, { all, find, get, nearest, type Nearby } from 'areacodes';

export async function summary(): Promise<readonly string[]> {
  const everything = await all();
  const colorado = await find({ country: 'US', region: 'CO' });
  const denver = await get('303');
  const boulder = await areaCodes.lookup('720-555-0100');
  const close: readonly Nearby[] = await nearest(
    { latitude: 39.74, longitude: -104.99 },
    { limit: 3, type: 'geographic' },
  );
  return [
    `${String(everything.length)} area codes`,
    `${String(colorado.length)} in Colorado`,
    denver?.regionName ?? 'unknown',
    boulder?.regionName ?? 'unknown',
    ...close.map(
      item => `${item.areaCode.areaCode}: ${item.distanceKm.toFixed(0)} km`,
    ),
  ];
}
