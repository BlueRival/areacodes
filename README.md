# areacodes

[![Release](https://github.com/BlueRival/areacodes/actions/workflows/release.yml/badge.svg)](https://github.com/BlueRival/areacodes/actions/workflows/release.yml)
[![Security](https://github.com/BlueRival/areacodes/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/BlueRival/areacodes/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/BlueRival/areacodes/badge)](https://scorecard.dev/viewer/?uri=github.com/BlueRival/areacodes)
[![npm](https://img.shields.io/npm/v/areacodes)](https://www.npmjs.com/package/areacodes)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The area codes of the North American Numbering Plan, held in memory. Look up the area code of a
phone number, find area codes by state, province, city or type, sort them by distance from a
point, or take the whole dataset. No dependencies.

Home page: https://bluerival.com/oss/areacodes

## Install

```sh
npm install areacodes
```

Node.js 22.18 or later.

## Usage

Every function returns a promise.

```js
const areaCodes = require('areacodes');
// or: import * as areaCodes from 'areacodes';

const record = await areaCodes.lookup('+1 (303) 555-1234');
// { areaCode: '303', type: 'geographic', country: 'US', region: 'CO',
//   regionName: 'Colorado', city: 'Denver',
//   location: { latitude: 39.899441, longitude: -104.748683 },
//   overlays: ['720', '983'] }

const nearby = await areaCodes.nearest(
  { latitude: 40.7128, longitude: -74.006 },
  { limit: 3 },
);
// [{ areaCode: { areaCode: '212', ... }, distanceKm: 0.2 }, ...]

const colorado = await areaCodes.find({ country: 'US', region: 'CO' });
const everything = await areaCodes.all();
```

## Functions

### all()

Every area code, sorted by code.

### get(areaCode)

The record of an area code given as three digits, such as `'303'`. Resolves to `undefined`
when the code is not in the dataset.

### lookup(phoneNumber)

The record of the area code of a phone number. The number may be written with spaces, dashes,
dots and parentheses, with or without the country code 1, and with a leading `+` when the
country code follows: `3035551234`, `(303) 555-1234`, `1-303-555-1234`, `+1 303 555 1234`.

- Rejects with `InvalidInputError` when the text is not a phone number of the plan: letters, an
  extension, too few or too many digits, a country code other than 1, or an area code or
  exchange that starts with 0 or 1.
- Resolves to `undefined` when the number is valid but its area code is not in the dataset.

### find(query)

The area codes that match every field of the query, sorted by code. A field left out matches
everything, so `find({})` is the same as `all()`.

| Field     | Matches                                                          |
| --------- | ---------------------------------------------------------------- |
| `type`    | `'geographic'`, `'toll-free'` or `'non-geographic'`              |
| `country` | ISO 3166-1 alpha-2 code, such as `'US'` or `'CA'`                |
| `region`  | State or province code, such as `'CO'` or `'ON'`                 |
| `city`    | The main city of the code, without regard to upper or lower case |

### nearest(point, options)

The area codes nearest to a point first, each with its distance in kilometers along the surface
of the earth. `point` is `{ latitude, longitude }` in decimal degrees. `options` takes the fields
of a query, and `limit`, the most codes to return. Codes without a location, such as toll-free
codes, are left out.

Rejects with `InvalidInputError` when the point is not on the earth, or when `limit` is not a
whole number of 1 or more.

## Records

| Field        | Value                                                         |
| ------------ | ------------------------------------------------------------- |
| `areaCode`   | The three digits, as text                                     |
| `type`       | `'geographic'`, `'toll-free'` or `'non-geographic'`           |
| `country`    | ISO 3166-1 alpha-2 code of the country                        |
| `region`     | Code of the state or province                                 |
| `regionName` | Name of the state or province                                 |
| `city`       | The most populous place among the places the code serves      |
| `location`   | `{ latitude, longitude }`: the middle of the places it serves |
| `overlays`   | The other codes that serve the same area                      |

A field a code does not have, such as the city of a toll-free code, is left out. Records are
frozen: the same objects are handed to every caller, and none can change them.

## Speed

The dataset is indexed once, in memory, when the package loads. `get`, `lookup` and `find` are
lookups in that index. `nearest` measures the distance to every code with a location, a few
hundred, and answers in tens of microseconds. `npm run bench` measures both on your machine.

## Upgrading from 0.x

Version 1 has no callbacks and no class.

| 0.x                                    | 1.x                                         |
| -------------------------------------- | ------------------------------------------- |
| `new AreaCodes().get(phone, callback)` | `await lookup(phone)`                       |
| `new AreaCodes().getAll(callback)`     | `await all()`                               |
| error `'phone number not valid'`       | rejects with `InvalidInputError`            |
| error `'not found'`                    | resolves to `undefined`                     |
| `type: 'local'`                        | `type: 'geographic'`                        |
| `state`, `stateCode`                   | `regionName`, `region`, and a new `country` |

## Data

The dataset is built from public sources by `npm run update`, which writes `src/data.ts`:

- The area codes, their type, country, state or province, and overlays: the NPA report of the
  North American Numbering Plan Administrator (https://www.nationalnanpa.com).
- The places each code serves: the rate centers of the NANPA rate center report for the United
  States and its territories, and the exchange areas of the central office code report of the
  Canadian Numbering Administrator (https://www.cnac.ca) for Canada.
- The names, locations and populations of those places: GeoNames (https://www.geonames.org),
  licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).

The places of a code are the rate centers or exchange areas that GeoNames knows by name. The
codes of other countries of the plan have no state or province, so their city and location come
from all the places GeoNames lists for the country. Codes not in service are left out.

Every week a GitHub workflow runs the update. When the data changed, it opens a pull request,
and merging that pull request publishes a new revision. An update that removes no area code and
changes at most 10% of the records merges by itself. Any other update waits for a maintainer to
review it.

## License

MIT
