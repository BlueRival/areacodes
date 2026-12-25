// One update: downloads the sources the configuration names, reads them, builds the records
// and compares them with the current ones.

import type { AreaCode } from '../src/types.ts';
import { countryRecords, serviceRecord } from '../src/world-rows.ts';
import { buildAreaCodes, type Sources } from './build.mts';
import { compareAreaCodes, type Comparison } from './compare.mts';
import type { Config } from './config.mts';
import { parseCsv } from './csv.mts';
import {
  exchangeAreas,
  geoNamesPlaces,
  nanpCountries,
  planCodes,
  rateCenters,
} from './sources.mts';
import { numberPlans } from './plans.mts';
import { callingCodes, numberRanges } from './ranges.mts';
import { buildWorld, type World, type WorldSources } from './world.mts';
import { admin1Regions, type IsoCodes, namedPlaces } from './world-sources.mts';
import { readFirstSheet } from './xlsx.mts';
import { readZipEntry } from './zip.mts';

export interface Update {
  /** The area codes of +1. */
  readonly records: readonly AreaCode[];
  readonly world: World;
  /** The records of +1 and of the world, as the package holds them. */
  readonly all: readonly AreaCode[];
  readonly comparison: Comparison;
}

type Fetch = (url: string) => Promise<Response>;

async function download(fetcher: Fetch, url: string): Promise<Uint8Array> {
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${String(response.status)}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

const text = (bytes: Uint8Array): string => Buffer.from(bytes).toString('utf8');

/** Downloads and reads the sources the configuration names. */
export async function readSources(
  config: Config,
  fetcher: Fetch,
): Promise<Sources> {
  const [plan, centers, areas, places] = await Promise.all([
    download(fetcher, config.plan),
    download(fetcher, config.rateCenters),
    download(fetcher, config.exchangeAreas.url),
    download(fetcher, config.places.url),
  ]);
  return {
    codes: planCodes(parseCsv(text(plan))),
    exchanges: [
      ...rateCenters(readFirstSheet(centers)),
      ...exchangeAreas(
        parseCsv(text(readZipEntry(areas, config.exchangeAreas.entry))),
      ),
    ],
    places: geoNamesPlaces(
      text(readZipEntry(places, config.places.entry)),
      nanpCountries(),
    ),
  };
}

/** Downloads and reads the sources of the world outside +1. */
export async function readWorldSources(
  config: Config,
  isoCodes: IsoCodes,
  fetcher: Fetch,
): Promise<WorldSources> {
  const [archive, plans, places, regions] = await Promise.all([
    download(fetcher, config.ranges.url),
    download(fetcher, config.plans),
    download(fetcher, config.worldPlaces.url),
    download(fetcher, config.regions),
  ]);
  const file = (name: string): string =>
    text(readZipEntry(archive, `${config.ranges.entry}/${name}`));
  const codes = callingCodes(file('metadata.csv'));
  return {
    codes,
    ranges: new Map(
      codes
        .filter(code => code.countryCode !== '1' && code.countries.length > 0)
        .map(({ countryCode }) => [
          countryCode,
          numberRanges(file(`${countryCode}/ranges.csv`), countryCode),
        ]),
    ),
    plans: numberPlans(text(plans)),
    places: namedPlaces(text(readZipEntry(places, config.worldPlaces.entry))),
    regions: admin1Regions(text(regions), isoCodes),
  };
}

/** What the package holds today, and the ISO 3166-2 codes of the states. */
export interface Current {
  readonly records: readonly AreaCode[];
  readonly isoCodes: IsoCodes;
}

/** Builds the records from the sources and compares them with the current ones. */
export async function runUpdate(
  config: Config,
  current: Current,
  fetcher: Fetch,
): Promise<Update> {
  const [sources, worldSources] = await Promise.all([
    readSources(config, fetcher),
    readWorldSources(config, current.isoCodes, fetcher),
  ]);
  const records = buildAreaCodes(sources);
  const world = buildWorld(worldSources);
  const all = [
    ...records,
    ...world.countries.flatMap(countryRecords),
    ...world.services.map(serviceRecord),
  ];
  return {
    records,
    world,
    all,
    comparison: compareAreaCodes(current.records, all, config.maxChangedShare),
  };
}
