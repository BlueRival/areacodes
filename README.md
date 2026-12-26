# areacodes

<img src="https://bluerival.com/oss/areacodes/_assets/_mascot/icon_center_300.png" alt="The areacodes bison" width="180" align="right">

[![Release](https://github.com/BlueRival/areacodes/actions/workflows/release.yml/badge.svg)](https://github.com/BlueRival/areacodes/actions/workflows/release.yml)
[![codecov](https://codecov.io/gh/BlueRival/areacodes/branch/main/graph/badge.svg)](https://codecov.io/gh/BlueRival/areacodes)
[![Quality Gate Status](https://sonarqube.us/api/project_badges/measure?project=BlueRival_areacodes&metric=alert_status)](https://sonarqube.us/summary/new_code?id=BlueRival_areacodes)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/BlueRival/areacodes/badge)](https://scorecard.dev/viewer/?uri=github.com/BlueRival/areacodes)
[![Socket Badge](https://badge.socket.dev/npm/package/areacodes)](https://badge.socket.dev/npm/package/areacodes)

**The country, state, city and location of a phone number of any country, and the area codes near a place, from memory,
with nothing sent anywhere.**

[Documentation and examples](https://bluerival.com/oss/areacodes) | [Change log](https://github.com/BlueRival/areacodes/blob/main/CHANGELOG.md)

areacodes holds the country codes and area codes of the world in memory. It is for JavaScript and TypeScript code that
needs a rough idea of where a phone number is from, or which area codes serve a place.

- **Worldwide:** every country, and about 17,500 area codes. A number with no area code gives its country.
- **Reads what people write:** `020 7946 0018` in Great Britain, `8 (495) 123-45-67` in Russia, `1-800-FLOWERS` in the
  United States.
- **Fast:** the data is indexed once, when the package loads. `lookup()` answers in less than a microsecond.
- **Current:** the data is built again every week from public sources.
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

const records = await lookup('+44 20 7946 0018');
// [{ countryCode: '44', areaCode: '20', type: 'geographic', country: 'GB', region: 'ENG', regionName: 'England',
//    city: 'London', location: { latitude: 51.50853, longitude: -0.12574 }, overlays: [] }]

const near = await nearest(
  { latitude: 52.52, longitude: 13.405 },
  { limit: 2 },
);
// [{ areaCode: { countryCode: '49', areaCode: '30', city: 'Berlin', ... }, distanceKm: 0.6 },
//  { areaCode: { countryCode: '49', areaCode: '3328', city: 'Teltow', ... }, distanceKm: 16.2 }]
```

## Exports

| Export                                    | What it does                                                           |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| [`lookup`](#lookup)                       | Resolves to the area code or country of a phone number.                |
| [`find`](#find)                           | Resolves to the records that match a query.                            |
| [`nearest`](#nearest)                     | Resolves to the area codes nearest to a point, with their distance.    |
| [`get`](#get), [`all`](#all)              | Deprecated: use `find`.                                                |
| [`InvalidInputError`](#invalidinputerror) | The error a function rejects with when its input cannot be what it is. |

## Usage

**TypeScript, and JavaScript in ES modules:**

```typescript
import { lookup, find, nearest, InvalidInputError } from 'areacodes';
```

**JavaScript in CommonJS:**

```javascript
const { lookup, find, nearest, InvalidInputError } = require('areacodes');
```

The examples below use no type annotations, so they are the same in TypeScript and JavaScript. In CommonJS, put `await`
inside an `async` function.

Every function returns a promise of a list. When nothing matches, the list is empty. The types are exported too:
`AreaCode`, `AreaCodeType`, `Location`, `Query`, `LookupOptions`, `NearestOptions` and `Nearby`.
`import areaCodes from 'areacodes'` gives the same functions and `InvalidInputError` on one object. `import` and
`require` load one copy of the package, so an error from either is an `instanceof InvalidInputError` from the other.

The records are of the type `AreaCode`. There is one for each area code in each country, and one for each country:

| Field         | Value                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `countryCode` | The country code, as text and without the plus sign: `'1'`, `'44'`                                                                                                 |
| `areaCode`    | The area code, as text. The record of a whole country has none                                                                                                     |
| `type`        | `'geographic'`, `'toll-free'`, `'non-geographic'` or `'country'`                                                                                                   |
| `country`     | ISO 3166-1 alpha-2 code of the country                                                                                                                             |
| `region`      | ISO 3166-2 code of the state or province, without the country: `'CO'`, `'BE'`                                                                                      |
| `regionName`  | Name of the state or province                                                                                                                                      |
| `city`        | The most populous of the places where many of its numbers are                                                                                                      |
| `location`    | A `Location`, with `latitude` and `longitude`: the middle of the places it serves. For islands and whole countries it is the place nearest to that middle, on land |
| `overlays`    | The other codes that serve the same area. Known for country code 1 only, and empty elsewhere                                                                       |

A field that a code does not have or that is not known is left out: it is never a guess. Records are frozen: the same
objects are handed to every caller, and none can change them.

An area code has no leading 0 unless the 0 is a part of it. London is `20`, not `020`: the 0 is what people inside the
country dial in front of any area code, and it falls away after the country code, as in `+44 20 7946 0018`. In Italy the
0 stays, as in `+39 06 1234 5678`, so Rome is `06`.

### lookup()

```typescript
await lookup('(303) 555-0100', { country: 'US' });
// [{ countryCode: '1', areaCode: '303', country: 'US', region: 'CO', city: 'Denver', ... }]

await lookup('+49 151 23456789');
// [{ countryCode: '49', type: 'country', country: 'DE', ... }]    a mobile number, which has no area code

await lookup('303 555 0100');
// rejects with InvalidInputError: "303 555 0100" does not say its country: start it with + and the country code, or
// give the option country
```

Resolves to the record of the area code of a phone number. A number that starts with a plus sign and its country code
needs nothing else. For any other number, the option `country`, an ISO 3166-1 alpha-2 code, says in which country it is
dialed. The number is then read as a phone there reads it, a call to another country included:

| Number                | `country` | Result                                                                        |
| --------------------- | --------- | ----------------------------------------------------------------------------- |
| `020 7946 0018`       | `'GB'`    | London, `20`                                                                  |
| `016977 2345`         | `'GB'`    | Brampton, `16977`                                                             |
| `+44 1481 712345`     |           | Saint Peter Port in Guernsey, `1481`                                          |
| `033203 12345`        | `'DE'`    | Kleinmachnow, `33203`                                                         |
| `06 1 234 5678`       | `'HU'`    | Budapest, `1`                                                                 |
| `8 (495) 123-45-67`   | `'RU'`    | Moscow, `495`                                                                 |
| `+7 727 123 4567`     |           | Almaty in Kazakhstan, `727`                                                   |
| `+54 9 11 2345 6789`  |           | Buenos Aires, `11`: in Argentina a mobile number has an area code             |
| `011 44 20 7946 0018` | `'US'`    | London, `20`                                                                  |
| `1-800-FLOWERS`       | `'US'`    | toll-free, `800`                                                              |
| `+65 6123 4567`       |           | Singapore, which has no area codes                                            |
| `+47 406 12 345`      |           | two records, Norway, and Svalbard and Jan Mayen, which share the number range |

- Resolves to the record of the country when the number has no area code, or one that is not known. Most mobile numbers
  outside country code 1 have none.
- Resolves to more than one record when countries share the numbers.
- Resolves to an empty list for a number with country code 1 whose area code is not in service.
- Rejects with `InvalidInputError` when the text is not a phone number, when it has too few or too many digits for its
  country, or when it does not say its country.

Numbers are read by the same rules as in Google's [libphonenumber](https://github.com/google/libphonenumber), and a test
compares the two. areacodes does not say whether a number is in use, or whether it is a mobile number.

### get()

Deprecated: use [`find({ areaCode })`](#find), which gives the same list. Version 3 removes `get()`.

```typescript
await get('212', { countryCode: '1' });
// [{ countryCode: '1', areaCode: '212', type: 'geographic', country: 'US', region: 'NY', regionName: 'New York',
//    city: 'New York City', location: { latitude: 40.71427, longitude: -74.00597 }, overlays: ['332', '646', '917'] }]

await get('20');
// London, Amsterdam, Nairobi and the others with this area code

await get('99999');
// []
```

Resolves to the records of an area code, in every country that has it. The second argument is a [query](#find) that
narrows them down.

### find()

```typescript
await find({ country: 'US', region: 'CO' });
// the records of 303, 719, 720, 748, 970 and 983

await find({ city: 'toronto' });
// the records of 416, 437, 647 and 942

await find({ areaCode: '20' });
// London, Amsterdam, Nairobi and the others with this area code

await find({ countryCode: '44', type: 'country' });
// the records of Great Britain, Guernsey, the Isle of Man and Jersey
```

Resolves to the records that match every field of the query, sorted by country code and then by area code. A field left
out matches everything, so `find({})` gives every record.

| Field         | Matches                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `type`        | `'geographic'`, `'toll-free'`, `'non-geographic'` or `'country'`                                                                                                               |
| `areaCode`    | Area code, without the 0 that people dial in front of it: `'20'` for London                                                                                                    |
| `countryCode` | Country code, such as `'1'` or `'44'`                                                                                                                                          |
| `country`     | ISO 3166-1 alpha-2 code, such as `'US'` or `'GB'`. `'PR'` gives the area codes of Puerto Rico, and `'US'` gives them too; the same holds for Guam and the other US territories |
| `region`      | ISO 3166-2 code without the country, such as `'CO'`. Give `country` too: other countries use the same codes                                                                    |
| `city`        | The main city of the code, without regard to upper or lower case                                                                                                               |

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
records to return. Codes without a location, such as toll-free codes, are left out. The record of a whole country is
in the list only when none of its area codes has a location.

Give a `limit` where you can. With one, `nearest()` looks only at the places near the latitude of the point and answers in
tens of microseconds. Without one, it sorts every place of the world.

Rejects with `InvalidInputError` when the point is not on the earth, or when `limit` is not a whole number of 1 or
more.

### all()

Deprecated: use [`find({})`](#find), which gives the same list. Version 3 removes `all()`.

```typescript
const everything = await all();
// [{ countryCode: '1', type: 'country', country: 'AG', ... }, ..., { countryCode: '1', areaCode: '201', ... }, ...]
```

Resolves to every record, sorted by country code and then by area code.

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

The error every function rejects with when its input cannot be what the function asks for: a phone number, a country, a
point or a limit. Its `name` is `'InvalidInputError'`, and its message says what was wrong.

## Data

The dataset is built from public sources.

For country code 1, the United States, Canada and the Caribbean countries that share it:

- The area codes, their type, country, state or province, and overlays: the NPA report of the North American
  Numbering Plan Administrator (https://www.nanpa.com).
- The places each code serves: the rate centers of the NANPA rate center report for the United States and its
  territories, and the exchange areas of the central office code report of the Canadian Numbering Administrator
  (https://www.cnac.ca) for Canada.

For every other country:

- The area codes, the names of their places, and how numbers are written and dialed: libphonenumber
  (https://github.com/google/libphonenumber), Copyright The Libphonenumber Authors, licensed under the Apache License
  2.0 (https://www.apache.org/licenses/LICENSE-2.0). areacodes changes them into its own records.
- The codes of the states and provinces: ISO 3166-2, from Wikidata (https://www.wikidata.org), CC0.

For all of them, the names, locations and populations of the places: GeoNames (https://www.geonames.org), licensed under
CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).

What to expect of it:

- The places of a code are those that GeoNames knows by name. Where several places of a country share a name and it is
  not clear which one is meant, the record has the name and no location. About 3 of 4 area codes have a location.
- In country code 1, codes not in service are left out. The codes of its Caribbean countries have no state or province.
- A country with no area codes, such as France or Singapore, has only the record of the country.

A GitHub workflow builds the data again every week. A change that removes no area code and changes at most 10% of the
records is released as a new revision once every check passes. Any other change is reviewed first.
[CONTRIBUTING.md](https://github.com/BlueRival/areacodes/blob/main/CONTRIBUTING.md#data-update) says how the update
works.

## Version 2

Version 2 covers every country. Version 1 covered country code 1 only.

### Look up a phone number

```javascript
// Version 1
const record = await lookup('303-555-1234'); // the record, or undefined

// Version 2
const [record] = await lookup('303-555-1234', { country: 'US' }); // the list has no record, one or more
```

`lookup()` resolves to a list. A number without a plus sign needs the option `country`. A number of another country, an
extension or letters no longer reject.

### Get an area code

```javascript
// Version 1
const record = await get('303');

// Version 2
const [record] = await get('303', { countryCode: '1' });
```

`get()` resolves to a list, because countries have the same area codes.

### Find and sort area codes

```javascript
// Version 1
await find({ region: 'CO' });
await nearest(point, { limit: 3 });
await all();

// Version 2
await find({ countryCode: '1', region: 'CO' });
await nearest(point, { countryCode: '1', limit: 3 });
await find({ countryCode: '1' });
```

These functions cover the whole world. Give `countryCode: '1'` to stay in the area of version 1.

### Record fields

```javascript
// Version 1
{ areaCode: '303', type: 'geographic', country: 'US', ... }

// Version 2
{ countryCode: '1', areaCode: '303', type: 'geographic', country: 'US', ... }
{ countryCode: '1', type: 'country', country: 'US', ... }
```

Each record has the new field `countryCode`. Each country has a record of the new type `'country'`, which has no
`areaCode`.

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
| 2       | `main` | New features and all fixes. |

Versions 0 and 1 get no fixes and no new data.

## Contribute

[CONTRIBUTING.md](https://github.com/BlueRival/areacodes/blob/main/CONTRIBUTING.md) says how to build and test
areacodes, how to open a pull request, who may merge it, and how a change is released.

## Security

See [SECURITY.md](https://github.com/BlueRival/areacodes/blob/main/SECURITY.md) to report a vulnerability.

## License

MIT. See [LICENSE](https://github.com/BlueRival/areacodes/blob/main/LICENSE). The data has the licenses that
[Data](#data) names. The license of libphonenumber is in the package, in `licenses/libphonenumber.txt`.
