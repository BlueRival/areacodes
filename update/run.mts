// One update: downloads the sources the configuration names, reads them, builds the records
// and compares them with the current ones.

import type { AreaCode } from '../src/types.ts';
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
import { readFirstSheet } from './xlsx.mts';
import { readZipEntry } from './zip.mts';

export interface Update {
  readonly records: readonly AreaCode[];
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

/** Builds the records from the sources and compares them with the current ones. */
export async function runUpdate(
  config: Config,
  current: readonly AreaCode[],
  fetcher: Fetch,
): Promise<Update> {
  const records = buildAreaCodes(await readSources(config, fetcher));
  return {
    records,
    comparison: compareAreaCodes(current, records, config.maxChangedShare),
  };
}
