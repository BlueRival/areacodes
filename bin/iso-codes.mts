// Writes update/iso-3166-2.json: the ISO 3166-2 code of each state or province of GeoNames, from
// Wikidata (CC0), which holds both the code and the GeoNames number of each. The weekly update
// does not run it, because anyone can edit Wikidata: run it with `npm run iso-codes`, and read
// the change before it is merged.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseConfig } from '../update/config.mts';
import { parseCsv } from '../update/csv.mts';

const QUERY =
  'SELECT ?iso ?geo WHERE { ?region wdt:P300 ?iso ; wdt:P1566 ?geo . }';
const ENDPOINT = 'https://query.wikidata.org/sparql';

const folder = fileURLToPath(new URL('../update', import.meta.url));

async function download(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { accept: 'text/csv', 'user-agent': 'areacodes update' },
  });
  if (!response.ok) {
    throw new Error(`${url} answered ${String(response.status)}`);
  }
  return await response.text();
}

const config = parseConfig(readFileSync(join(folder, 'config.json'), 'utf8'));
const [regions, answer] = await Promise.all([
  download(config.regions),
  download(`${ENDPOINT}?query=${encodeURIComponent(QUERY)}`),
]);
const keys = new Map(
  regions.split('\n').map(line => {
    const [key = '', , , id = ''] = line.split('\t');
    return [id, key];
  }),
);
const codes = new Map<string, Set<string>>();
for (const [iso = '', id = ''] of parseCsv(answer).slice(1)) {
  const key = keys.get(id) ?? '';
  if (key !== '' && iso.startsWith(`${key.slice(0, 2)}-`)) {
    codes.set(key, (codes.get(key) ?? new Set()).add(iso.slice(3)));
  }
}
// A state that Wikidata gives several codes has none here.
const known = [...codes]
  .flatMap(([key, [code = '', ...others]]) =>
    others.length === 0 ? [[key, code] as const] : [],
  )
  .toSorted(([left], [right]) => left.localeCompare(right));
writeFileSync(
  join(folder, 'iso-3166-2.json'),
  `${JSON.stringify(Object.fromEntries(known), null, 2)}\n`,
);
process.stdout.write(`${String(known.length)} codes\n`);
