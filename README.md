# areacodes

<img src="https://bluerival.com/oss/areacodes/_assets/_mascot/icon_center_300.png" alt="The areacodes bison" width="180" align="right">

[![Release](https://github.com/BlueRival/areacodes/actions/workflows/release.yml/badge.svg)](https://github.com/BlueRival/areacodes/actions/workflows/release.yml)
[![codecov](https://codecov.io/gh/BlueRival/areacodes/branch/main/graph/badge.svg)](https://codecov.io/gh/BlueRival/areacodes)
[![Quality Gate Status](https://sonarqube.us/api/project_badges/measure?project=BlueRival_areacodes&metric=alert_status)](https://sonarqube.us/summary/new_code?id=BlueRival_areacodes)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/BlueRival/areacodes/badge)](https://scorecard.dev/viewer/?uri=github.com/BlueRival/areacodes)
[![Socket Badge](https://badge.socket.dev/npm/package/areacodes)](https://badge.socket.dev/npm/package/areacodes)

**The city, state or province, and location of a North American phone number, and the area codes near a place, from
memory, with nothing sent anywhere.**

[Documentation and examples](https://bluerival.com/oss/areacodes) | [Change log](https://github.com/BlueRival/areacodes/blob/main/CHANGELOG.md)

areacodes holds every area code of the North American Numbering Plan in memory: the United States, Canada and the
Caribbean countries of the plan. It is for JavaScript and TypeScript code that needs a rough idea of where a phone
number is from, or which area codes serve a place.

- **Complete:** every area code in service, with its type, country, state or province, main city, location and
  overlays.
- **Fast:** the data is indexed once, when the package loads. `nearest()` answers in tens of microseconds.
- **Current:** the data is built from the numbering administrators' reports, and built again every week.
- **Typed:** the records, the queries and the results are TypeScript types.
- **No dependencies.**

<br clear="right">

## Install

```sh
npm install areacodes
```

areacodes runs on Node.js 22.18.0 and newer. Its types need TypeScript 4.7 or newer.

## Quick start

```typescript
import { lookup, nearest } from 'areacodes';

const record = await lookup('+1 (303) 555-1234');
// { areaCode: '303', type: 'geographic', country: 'US', region: 'CO', regionName: 'Colorado',
//   city: 'Denver', location: { latitude: 39.899441, longitude: -104.748683 }, overlays: ['720', '983'] }

const near = await nearest(
  { latitude: 40.7128, longitude: -74.006 },
  { limit: 2 },
);
// [{ areaCode: { areaCode: '212', city: 'New York City', ... }, distanceKm: 0.2 },
//  { areaCode: { areaCode: '332', city: 'New York City', ... }, distanceKm: 0.2 }]
```

## Exports

| Export                                    | What it does                                                           |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| [`all`](#all)                             | Resolves to every area code.                                           |
| [`get`](#get)                             | Resolves to the record of one area code.                               |
| [`lookup`](#lookup)                       | Resolves to the record of the area code of a phone number.             |
| [`find`](#find)                           | Resolves to the area codes that match a query.                         |
| [`nearest`](#nearest)                     | Resolves to the area codes nearest to a point, with their distance.    |
| [`InvalidInputError`](#invalidinputerror) | The error a function rejects with when its input cannot be what it is. |

## Usage

```typescript
import { all, get, lookup, find, nearest, InvalidInputError } from 'areacodes';
```

```javascript
const {
  all,
  get,
  lookup,
  find,
  nearest,
  InvalidInputError,
} = require('areacodes');
```

Every function returns a promise. The types are exported too: `AreaCode`, `AreaCodeType`, `Location`, `Query`,
`NearestOptions` and `Nearby`. `import areaCodes from 'areacodes'` gives the same functions and `InvalidInputError`
on one object. `import` and `require` load one copy of the package, so an error from either is an
`instanceof InvalidInputError` from the other.

Every function resolves to records of the type `AreaCode`:

| Field        | Value                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `areaCode`   | The three digits, as text                                                                                                                               |
| `type`       | `'geographic'`, `'toll-free'` or `'non-geographic'`                                                                                                     |
| `country`    | ISO 3166-1 alpha-2 code of the country                                                                                                                  |
| `region`     | Code of the state or province                                                                                                                           |
| `regionName` | Name of the state or province                                                                                                                           |
| `city`       | The most populous place among the places the code serves                                                                                                |
| `location`   | A `Location`, with `latitude` and `longitude`: the middle of the places it serves. For islands it is the place nearest to that middle, so it is on land |
| `overlays`   | The other codes that serve the same area                                                                                                                |

A field a code does not have, such as the city of a toll-free code, is left out. Records are frozen: the same objects
are handed to every caller, and none can change them.

### all()

```typescript
const everything = await all();
// [{ areaCode: '201', ... }, { areaCode: '202', ... }, ...]
```

Resolves to every area code, sorted by code.

### get()

```typescript
const record = await get('212');
// { areaCode: '212', type: 'geographic', country: 'US', region: 'NY', regionName: 'New York',
//   city: 'New York City', location: { latitude: 40.71427, longitude: -74.00597 }, overlays: ['332', '646', '917'] }

const none = await get('999');
// undefined
```

Resolves to the record of an area code given as three digits. Resolves to `undefined` when the code is not in the
dataset.

### lookup()

```typescript
const record = await lookup('1-303-555-1234');
// { areaCode: '303', city: 'Denver', ... }

await lookup('303-555');
// rejects with InvalidInputError: Not a phone number of the North American Numbering Plan: "303-555"
```

Resolves to the record of the area code of a phone number. The number may be written with spaces, dashes, dots and
parentheses, with or without the country code 1, and with a leading plus sign when the country code follows. Each of
these is the same number:

```text
3035551234
(303) 555-1234
1-303-555-1234
+1 303 555 1234
```

- Rejects with `InvalidInputError` when the text is not a phone number of the plan: letters, an extension, too few or
  too many digits, a country code other than 1, or an area code or exchange that starts with 0 or 1.
- Resolves to `undefined` when the number is valid but its area code is not in the dataset.

### find()

```typescript
const colorado = await find({ country: 'US', region: 'CO' });
// the records of 303, 719, 720, 748, 970 and 983

const toronto = await find({ city: 'toronto' });
// the records of 416, 437, 647 and 942
```

Resolves to the area codes that match every field of the query, sorted by code. A field left out matches everything,
so an empty query matches every code, as `all()` does.

| Field     | Matches                                                          |
| --------- | ---------------------------------------------------------------- |
| `type`    | `'geographic'`, `'toll-free'` or `'non-geographic'`              |
| `country` | ISO 3166-1 alpha-2 code, such as `'US'` or `'CA'`                |
| `region`  | State or province code, such as `'CO'` or `'ON'`                 |
| `city`    | The main city of the code, without regard to upper or lower case |

### nearest()

```typescript
const near = await nearest(
  { latitude: 43.6532, longitude: -79.3832 },
  { country: 'CA', limit: 2 },
);
// [{ areaCode: { areaCode: '416', ... }, distanceKm: 0.1 },
//  { areaCode: { areaCode: '437', ... }, distanceKm: 0.1 }]
```

Resolves to the area codes nearest to a point first, each with its distance in kilometers along the surface of the
earth. The point is a `Location`, in decimal degrees. The options take the fields of a query, and `limit`, the most
codes to return. Codes without a location, such as toll-free codes, are left out. It measures the distance to every
code with a location, a few hundred, and answers in tens of microseconds.

Rejects with `InvalidInputError` when the point is not on the earth, or when `limit` is not a whole number of 1 or
more.

### InvalidInputError

```typescript
try {
  await nearest({ latitude: 91, longitude: 0 });
} catch (error) {
  if (error instanceof InvalidInputError) {
    console.log(error.message); // Not a point on the earth: latitude 91, longitude 0
  }
}
```

The error every function rejects with when its input cannot be what the function asks for: a phone number, a point or
a limit. Its `name` is `'InvalidInputError'`, and its message says what was wrong.

## Data

The dataset is built from public sources:

- The area codes, their type, country, state or province, and overlays: the NPA report of the North American
  Numbering Plan Administrator (https://www.nanpa.com).
- The places each code serves: the rate centers of the NANPA rate center report for the United States and its
  territories, and the exchange areas of the central office code report of the Canadian Numbering Administrator
  (https://www.cnac.ca) for Canada.
- The names, locations and populations of those places: GeoNames (https://www.geonames.org), licensed under CC BY 4.0
  (https://creativecommons.org/licenses/by/4.0/).

The places of a code are the rate centers or exchange areas that GeoNames knows by name. The codes of other countries
of the plan have no state or province, so their city and location come from all the places GeoNames lists for the
country. Codes not in service are left out. A GitHub workflow builds the data again every week. A change that
removes no area code and changes at most 10% of the records is released as a new revision once every check passes. A
maintainer checks any other change first.
[CONTRIBUTING.md](https://github.com/BlueRival/areacodes/blob/main/CONTRIBUTING.md#data-update) says how the update
works.

## Version 1

Version 1 has no callbacks and no class, and its records name the country.

### Look up a phone number

```javascript
// Version 0
const AreaCodes = require('areacodes');
new AreaCodes().get('303-555-1234', (error, record) => {});

// Version 1
const { lookup } = require('areacodes');
const record = await lookup('303-555-1234');
```

The package no longer exports a class. `lookup()` takes the phone number that `get()` took, and returns a promise.

### Get every area code

```javascript
// Version 0
new AreaCodes().getAll((error, records) => {}); // { '201': { ... }, '202': { ... }, ... }

// Version 1
const records = await all(); // [{ areaCode: '201', ... }, { areaCode: '202', ... }, ...]
```

`getAll()` became `all()`. It resolves to an array sorted by code, and each record holds its own code.

### Errors

```javascript
// Version 0
new AreaCodes().get('nope', error => {}); // error.message: 'phone number not valid'
new AreaCodes().get('999-555-1234', error => {}); // error.message: 'not found'

// Version 1
await lookup('nope'); // rejects with InvalidInputError
await lookup('999-555-1234'); // undefined
```

A number that is not valid rejects with `InvalidInputError`. A valid number whose area code is not in the dataset is
not an error: it resolves to `undefined`.

### Record fields

```javascript
// Version 0
{ type: 'local', state: 'Colorado', stateCode: 'CO' }

// Version 1
{ type: 'geographic', regionName: 'Colorado', region: 'CO', country: 'US' }
```

The type `'local'` is now `'geographic'`. `state` and `stateCode` are now `regionName` and `region`, which hold a
state or a province, and the new field `country` names the country.

## Versions and Support

| Version | Branch | What it gets                |
| ------- | ------ | --------------------------- |
| 1       | `main` | New features and all fixes. |

Version 0 gets no fixes.

## Contribute

[CONTRIBUTING.md](https://github.com/BlueRival/areacodes/blob/main/CONTRIBUTING.md) says how to build and test
areacodes, how to open a pull request, who may merge it, and how a change is released.

## Security

See [SECURITY.md](https://github.com/BlueRival/areacodes/blob/main/SECURITY.md) to report a vulnerability.

## License

MIT. See [LICENSE](https://github.com/BlueRival/areacodes/blob/main/LICENSE).
