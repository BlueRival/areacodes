// The configuration of the update: where each source is, and the share of changed records a
// safe update may change: a safe update opens ready for review, any other as a draft.

import { z } from 'zod';

const URL_TEXT = z.url({ protocol: /^https$/u });
const ARCHIVE = z.object({ url: URL_TEXT, entry: z.string().min(1) });

const CONFIG = z.object({
  /** The NANPA NPA report, CSV. */
  plan: URL_TEXT,
  /** The NANPA rate center report, XLSX. */
  rateCenters: URL_TEXT,
  /** The CNAC central office code report: a zip archive and the CSV file in it. */
  exchangeAreas: ARCHIVE,
  /** The GeoNames places: a zip archive and the dump file in it. */
  places: ARCHIVE,
  /** The number ranges of libphonenumber: a zip archive and the folder in it. */
  ranges: ARCHIVE,
  /** The number plans of libphonenumber, XML. */
  plans: URL_TEXT,
  /** The GeoNames places outside +1: a zip archive and the dump file in it. */
  worldPlaces: ARCHIVE,
  /** The states and provinces of GeoNames. */
  regions: URL_TEXT,
  /** The share of changed records, 0 to 1, that a safe update may change. */
  maxChangedShare: z.number().min(0).max(1),
});

export type Config = z.output<typeof CONFIG>;

/** The configuration in the text of a JSON file. Throws an error that names every problem. */
export function parseConfig(text: string): Config {
  const result = CONFIG.safeParse(JSON.parse(text));
  if (!result.success) {
    throw new Error(
      `the update configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
