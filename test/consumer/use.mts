// A user's file that loads areacodes with import. It is type checked, never run.

import areaCodes, {
  all,
  find,
  get,
  nearest,
  type LookupOptions,
  type Nearby,
} from 'areacodes';

export async function summary(): Promise<readonly string[]> {
  const everything = await all();
  const colorado = await find({ country: 'US', region: 'CO' });
  const denver = await get('303', { countryCode: '1' });
  const options: LookupOptions = { country: 'US' };
  const boulder = await areaCodes.lookup('720-555-0100', options);
  const close: readonly Nearby[] = await nearest(
    { latitude: 39.74, longitude: -104.99 },
    { limit: 3, type: 'geographic' },
  );
  return [
    `${String(everything.length)} area codes`,
    `${String(colorado.length)} in Colorado`,
    ...denver.map(record => record.regionName ?? 'unknown'),
    ...boulder.map(record => record.countryCode),
    ...close.map(
      item =>
        `${item.areaCode.areaCode ?? ''}: ${item.distanceKm.toFixed(0)} km`,
    ),
  ];
}
