import { describe, expect, it } from 'vitest';
import type { Config } from '../../update/config.mts';
import { runUpdate } from '../../update/run.mts';
import { storedZip } from './fixtures.mts';

const CONFIG: Config = {
  plan: 'https://example.com/plan.csv',
  rateCenters: 'https://example.com/centers.xlsx',
  exchangeAreas: { url: 'https://example.com/areas.zip', entry: 'areas.csv' },
  places: { url: 'https://example.com/places.zip', entry: 'places.txt' },
  ranges: { url: 'https://example.com/ranges.zip', entry: 'metadata' },
  plans: 'https://example.com/plans.xml',
  worldPlaces: { url: 'https://example.com/world.zip', entry: 'world.txt' },
  regions: 'https://example.com/regions.txt',
  maxChangedShare: 0.1,
};

const cell = (reference: string, value: string): string =>
  `<c r="${reference}" t="inlineStr"><is><t>${value}</t></is></c>`;

const SHEET = [
  '<worksheet><sheetData>',
  `<row r="1">${cell('A1', 'State')}${cell('B1', 'NPA')}${cell('C1', 'Rate Center Full Name')}</row>`,
  `<row r="2">${cell('A2', 'CO')}${cell('B2', '303')}${cell('C2', 'DENVER')}</row>`,
  '</sheetData></worksheet>',
].join('');

const DENVER = [
  '1',
  'Denver',
  'Denver',
  '',
  '39.74',
  '-104.98',
  'P',
  'PPLA',
  'US',
  '',
  'CO',
  '',
  '',
  '',
  '715000',
].join('\t');

const LONDON = [
  '2',
  'London',
  'London',
  '',
  '51.5',
  '-0.1',
  'P',
  'PPLC',
  'GB',
  '',
  'ENG',
  '',
  '',
  '',
  '8961989',
].join('\t');

const CODES = [
  'Calling Code;Main Region;Extra Regions;National Prefix',
  '1;"US";;"1"',
  '44;"GB";;"0"',
  '800;"001";;',
].join('\n');

const RANGES = [
  'Prefix;Length;Type;Tariff;Area Code Length;Regions;Geocode:en',
  '20;10;FIXED_LINE;STANDARD_RATE;2;"GB";"London"',
].join('\n');

const PLAN =
  '<territory id="GB" countryCode="44"><generalDesc><nationalNumberPattern>\\d{10}</nationalNumberPattern></generalDesc><fixedLine><possibleLengths national="10"/></fixedLine></territory>';

const FILES: Readonly<Record<string, Blob>> = {
  [CONFIG.plan]: new Blob([
    'File Date,x\nNPA_ID,USE,LOCATION,COUNTRY,IN_SERVICE,OVERLAY_COMPLEX,SERVICE\n303,G,CO,US,Y,,\n',
  ]),
  [CONFIG.rateCenters]: new Blob([
    storedZip({
      'xl/sharedStrings.xml': '<sst></sst>',
      'xl/worksheets/sheet1.xml': SHEET,
    }),
  ]),
  [CONFIG.exchangeAreas.url]: new Blob([
    storedZip({
      'areas.csv': 'NPA,CO Code (NXX),Status,Exchange Area,Province\n,,,,\n',
    }),
  ]),
  [CONFIG.ranges.url]: new Blob([
    storedZip({
      'metadata/metadata.csv': CODES,
      'metadata/44/ranges.csv': RANGES,
    }),
  ]),
  [CONFIG.plans]: new Blob([PLAN]),
  [CONFIG.worldPlaces.url]: new Blob([
    storedZip({ 'world.txt': `${LONDON}\n` }),
  ]),
  [CONFIG.regions]: new Blob(['GB.ENG\tEngland\tEngland\t6269131\n']),
  [CONFIG.places.url]: new Blob([storedZip({ 'places.txt': `${DENVER}\n` })]),
};

// The files are blobs, so the mock reads them the way a download arrives: later.
const serve = async (url: string): Promise<Response> => {
  const file = FILES[url];
  return file === undefined
    ? new Response('', { status: 404 })
    : new Response(await file.arrayBuffer());
};

const CURRENT = { records: [], isoCodes: { 'GB.ENG': 'ENG' } };

describe('runUpdate', () => {
  it('downloads and reads every source, builds the records and compares them with the current ones', async () => {
    const update = await runUpdate(CONFIG, CURRENT, serve);
    expect(update.records).toMatchObject([
      { areaCode: '303', region: 'CO', city: 'Denver' },
    ]);
    expect(update.comparison).toMatchObject({
      added: ['+1 303 US', '+44 GB', '+44 20 GB'],
      safe: true,
    });
    expect(update.all).toHaveLength(3);
    expect(update.all[2]).toEqual({
      countryCode: '44',
      areaCode: '20',
      type: 'geographic',
      country: 'GB',
      region: 'ENG',
      regionName: 'England',
      city: 'London',
      location: { latitude: 51.5, longitude: -0.1 },
      overlays: [],
    });
  });

  it('stops at a source that does not answer with its file', async () => {
    const moved = { ...CONFIG, plan: 'https://example.com/moved.csv' };
    await expect(runUpdate(moved, CURRENT, serve)).rejects.toThrow(
      'https://example.com/moved.csv answered 404',
    );
  });
});
