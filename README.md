# areacodes

<img src="https://bluerival.com/oss/areacodes/_assets/_mascot/icon_center_300.png" alt="The areacodes bison" width="180" align="right">

[![Release](https://github.com/BlueRival/areacodes/actions/workflows/release.yml/badge.svg)](https://github.com/BlueRival/areacodes/actions/workflows/release.yml)
[![codecov](https://codecov.io/gh/BlueRival/areacodes/branch/main/graph/badge.svg)](https://codecov.io/gh/BlueRival/areacodes)
[![Quality Gate Status](https://sonarqube.us/api/project_badges/measure?project=BlueRival_areacodes&metric=alert_status)](https://sonarqube.us/summary/new_code?id=BlueRival_areacodes)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/BlueRival/areacodes/badge)](https://scorecard.dev/viewer/?uri=github.com/BlueRival/areacodes)
[![Socket Badge](https://badge.socket.dev/npm/package/areacodes)](https://badge.socket.dev/npm/package/areacodes)

**Give it a phone number, and it tells you the country, state and city the number belongs to. Give it a place, and it
tells you the area codes there. It works for every country, and sends nothing over the network.**

[Documentation and examples](https://bluerival.com/oss/areacodes) | [Change log](https://github.com/BlueRival/areacodes/blob/main/CHANGELOG.md)

```typescript
import { lookup } from 'areacodes';

const [place] = await lookup('+1 303 555 0100');

place.city; // 'Denver'
place.regionName; // 'Colorado'
place.country; // 'US'
```

You do not need to know how phone numbers work to use it. [Phone numbers in one minute](#phone-numbers-in-one-minute)
explains the little you need.

- **Every country:** and about 17,500 area codes.
- **Reads what people type:** spaces, dashes, dots, brackets, extensions, and words such as `1-800-FLOWERS`.
- **Fast:** a lookup takes less than a microsecond.
- **Current:** we build the data again every week from public sources.
- **Typed**, and **no dependencies**.

<br clear="right">

## Install

```sh
npm install areacodes
```

areacodes runs on Node.js 22.18.0 and newer. Its types need TypeScript 4.7 or newer.

## Which function do I need?

It depends on what you have:

| You have                        | You want to know                 | Use                   |
| ------------------------------- | -------------------------------- | --------------------- |
| A phone number                  | Where is it from?                | [`lookup`](#lookup)   |
| A city, a state or an area code | Which area codes belong to it?   | [`find`](#find)       |
| A point on the map              | Which area codes are used there? | [`nearest`](#nearest) |

**`lookup`: you have a phone number, and want to know where it is from.** For example, a customer types a phone number in
your sign-up form, and you fill in the country and the city for them. Or you sort incoming calls by state.

```typescript
await lookup('+1 303 555 0100'); // Denver, Colorado, United States
```

**`find`: you know the name or the code of what you look for.** For example, you show every area code of Colorado in a
list, or a user picks the area code `303` and you show which city that is. It does not read phone numbers: use `lookup` for
those.

```typescript
await find({ country: 'US', region: 'CO' }); // 303, 719, 720, 748, 970 and 983
await find({ countryCode: '1', areaCode: '303' }); // Denver
```

**`nearest`: you know where something is, but not what the area codes there are.** For example, you have the coordinates
of a store and want to offer it a local phone number. `find` with the name of the city gives only that city. `nearest` goes
on to the towns around it, and tells you how far away each one is.

```typescript
await nearest({ latitude: 39.74, longitude: -104.99 }, { limit: 5 });
// 303, 720 and 983 for Denver, then 748 and 970 for Fort Collins
```

## Phone numbers in one minute

A full phone number has three parts. This one is in London:

| Part         | In `+44 20 7946 0018` | What it says                                                   |
| ------------ | --------------------- | -------------------------------------------------------------- |
| Country code | `44`                  | The country: the United Kingdom. It comes after the plus sign. |
| Area code    | `20`                  | The city or region in that country: London.                    |
| The rest     | `7946 0018`           | One phone in London. areacodes does not use this part.         |

**People often leave the country code out.** Inside the United Kingdom, people write the same number as `020 7946 0018`.
Nothing in that text says "United Kingdom", so you have to tell areacodes the country. The `0` in front is only a signal
to the phone network. It is not a part of the area code, which is still `20`.

**Not every number leads to a city.** These give you less:

- Some countries, such as Singapore and France, have no area codes. You get the country.
- In most countries, mobile numbers have no area code. You get the country. In the United States and Canada they do have
  one, so you get the city too.
- Toll-free numbers, such as `1-800-FLOWERS`, belong to no place.

**A number does not say where a person is.** People move and keep their number. Use the result as a good first guess, such
as a default city in a form, and not as proof.

## Import

**TypeScript, and JavaScript in ES modules:**

```typescript
import { lookup, find, nearest, InvalidInputError } from 'areacodes';
```

**JavaScript in CommonJS:**

```javascript
const { lookup, find, nearest, InvalidInputError } = require('areacodes');
```

The other examples use no type annotations, so they are the same in TypeScript and JavaScript. In CommonJS, put `await`
inside an `async` function.

Every function returns a promise of a list, so write `await` in front of the call. When nothing matches, the list is empty.

The package exports its types too: `AreaCode`, `AreaCodeType`, `Location`, `Query`, `LookupOptions`, `NearestOptions` and
`Nearby`. `import areaCodes from 'areacodes'` gives the same functions and `InvalidInputError` on one object. `import` and
`require` load one copy of the package, so an error from either is an `instanceof InvalidInputError` from the other.

## lookup()

Where is this phone number from?

There are two ways to call `lookup()`. Which one you need depends on how the number is written.

```typescript
// The number starts with a plus sign: it already has its country code.
await lookup('+44 20 7946 0018');

// The number has no plus sign: say which country it was written in.
await lookup('020 7946 0018', { country: 'GB' });
```

Both give the same result: a list with one [record](#the-record), which is an entry of our data.

Deprecated: use [`find({ areaCode })`](#find), which gives the same list. Version 3 removes `get()`.

```typescript
[
  {
    countryCode: '44', // the country code
    areaCode: '20', // the area code
    type: 'geographic', // the number belongs to a place
    country: 'GB', // the United Kingdom, as a two-letter code
    region: 'ENG', // the state, province or similar, as a code
    regionName: 'England', // and its name
    city: 'London',
    location: { latitude: 51.50853, longitude: -0.12574 },
    overlays: [], // other area codes for the same place
  },
];
```

`country` is the two-letter code of a country, from the standard
[ISO 3166-1 alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2): `US` for the United States, `GB` for the United
Kingdom, `DE` for Germany.

**Which country do I pass?** The country of the person who typed the number. A form often has it already, in the address.
If you do not know it, ask for the number with a plus sign and the country code.

### What you get for different numbers

You pass in the first two columns. You get back the other three. A dash means that there is no value: you leave `country`
out, or the record does not have the field.

| You pass: number      | You pass: `country` | You get: `country` | You get: `areaCode` | You get: `city` | Why                                                                       |
| --------------------- | ------------------- | ------------------ | ------------------- | --------------- | ------------------------------------------------------------------------- |
| `+1 303 555 0100`     | -                   | `US`               | `303`               | Denver          | It has a plus sign, so the number is enough.                              |
| `(303) 555-0100`      | `US`                | `US`               | `303`               | Denver          | The same number, as people in the United States write it.                 |
| `020 7946 0018`       | `GB`                | `GB`               | `20`                | London          | The first `0` is not a part of the area code.                             |
| `011 44 20 7946 0018` | `US`                | `GB`               | `20`                | London          | A call from the United States to London. There, `011` means "abroad".     |
| `+1 416 555 0100`     | -                   | `CA`               | `416`               | Toronto         | Canada and the United States share country code 1. The area code decides. |
| `+65 6123 4567`       | -                   | `SG`               | -                   | -               | Singapore has no area codes.                                              |
| `+49 151 23456789`    | -                   | `DE`               | -                   | -               | A German mobile number, which has no area code.                           |
| `1-800-FLOWERS`       | `US`                | -                  | `800`               | -               | A toll-free number belongs to no place.                                   |

### Why the result is a list

Nearly always the list has one record. There are two other cases:

- **More than one record:** a few countries share the same numbers. `+47 406 12 345` can be in Norway or in Svalbard, so you
  get a record for each. They are in alphabetical order, so the first one is not a better guess than the others.
- **No record:** the number starts with country code 1, and its area code is not in use, such as `999`.

```typescript
const [place] = await lookup(number, { country: 'US' });

if (place === undefined) {
  // no such area code
} else if (place.city === undefined) {
  // no city is known: use place.country, which only a number without a place, such as toll-free, lacks
} else {
  // place.city, place.regionName and place.country
}
```

### When the number is wrong

`lookup()` rejects with [`InvalidInputError`](#invalidinputerror) when it cannot read the number. The message says why:

| You pass: number | You pass: `country` | What is wrong                                                    |
| ---------------- | ------------------- | ---------------------------------------------------------------- |
| `hello`          | `US`                | It is not a phone number.                                        |
| `303-555`        | `US`                | It has too few digits for a number in the United States.         |
| `303 555 0100`   | -                   | It has no plus sign, and you did not say in which country it is. |

areacodes does not check that a number is in use, and does not say whether it is a mobile number. It reads numbers by the
same rules as Google's [libphonenumber](https://github.com/google/libphonenumber), and a test compares the two.

## The record

A record is one entry of our data: an area code, with what we know about its place. There is also a record for each country
as a whole. All three functions give you records, of the type `AreaCode`.

| Field         | What it says                                                                       | Example                                          |
| ------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------ |
| `countryCode` | The country code, without the plus sign                                            | `'44'`                                           |
| `areaCode`    | The area code. A country as a whole has none                                       | `'20'`                                           |
| `type`        | What kind of record it is: see below                                               | `'geographic'`                                   |
| `country`     | The country, as its two-letter ISO 3166-1 code                                     | `'GB'`                                           |
| `region`      | The state, province or similar, as its ISO 3166-2 code without the country         | `'ENG'`                                          |
| `regionName`  | The name of the region                                                             | `'England'`                                      |
| `city`        | The largest city among the main places with this area code. It can have others too | `'London'`                                       |
| `location`    | The middle of the area that has this code, not the place of one phone              | `{ latitude: 51.50853, longitude: -0.12574 }`    |
| `overlays`    | Other area codes for the same place. Known for country code 1 only                 | `[]`; for `303` in Denver it is `['720', '983']` |

`type` is one of four values:

- `'geographic'`: the area code belongs to a place.
- `'toll-free'`: the call costs the caller nothing, and the code belongs to no place.
- `'non-geographic'`: another code that belongs to no place, such as one for paid services.
- `'country'`: a country as a whole. You get it when there is no area code, or none that we know.

**Only `countryCode`, `type` and `overlays` are always there.** When we do not know a value, the record does not have the
field. We never fill in a guess. About 9 of 10 area codes have a city, and 3 of 4 have a location.

Codes are text and not numbers, because some start with a zero that counts: Rome is `'06'`. The records are frozen, so
your code cannot change them by accident.

## find()

Which area codes belong to this city, state or country? And which places have this area code?

```typescript
await find({ country: 'US', region: 'CO' });
// Colorado: 303, 719, 720, 748, 970 and 983

await find({ city: 'toronto' });
// 416, 437, 647 and 942

await find({ areaCode: '20' });
// London in the United Kingdom, Amsterdam in the Netherlands, Nairobi in Kenya, and others

await find({ areaCode: '20', country: 'GB' });
// London only

await find({});
// everything: all area codes and all countries
```

Each result is a [record](#the-record). You get those that match every field you give:

| Field         | What to give                                                                                                                                      | Example       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `areaCode`    | The area code, without the `0` that people write in front of it. Many countries can have the same one                                             | `'20'`        |
| `country`     | The two-letter code of the country. Puerto Rico, Guam and the other US territories have their own, such as `'PR'`, and are also found with `'US'` | `'US'`        |
| `region`      | The code of the state or province. Give `country` too, because other countries use the same codes                                                 | `'CO'`        |
| `city`        | The name of the city, in upper or lower case. It finds an area code only by its main city, the one in the record                                  | `'toronto'`   |
| `countryCode` | The country code. Countries can share one: `'1'` gives the United States, Canada and many countries of the Caribbean                              | `'1'`         |
| `type`        | One of the four [types](#the-record)                                                                                                              | `'toll-free'` |

## nearest()

Which area codes are used around here? Give a latitude and a longitude, and you get the closest area codes first.

```typescript
// A point in Toronto
await nearest(
  { latitude: 43.6532, longitude: -79.3832 },
  { country: 'CA', limit: 2 },
);
// [{ areaCode: { areaCode: '416', city: 'Toronto', ... }, distanceKm: 0.1 },
//  { areaCode: { areaCode: '437', city: 'Toronto', ... }, distanceKm: 0.1 }]
```

- `distanceKm` is the distance in kilometers, in a straight line over the earth, from your point to the `location` of the
  record.
- `limit` is the most records you want. Always give one if you can: it makes the search much faster.
- The other options are the fields of [`find`](#find). Here, `country: 'CA'` leaves out the United States.
- Area codes with no known location are not in the list. A country as a whole is there only when none of its area codes has
  a location.
- It rejects with `InvalidInputError` when the point is not on the earth, or when `limit` is not a whole number of 1 or
  more.

## InvalidInputError

A function rejects with this error when it cannot use what you gave it. `message` says what was wrong, in words you can
log.

```typescript
try {
  await lookup('303-555', { country: 'US' });
} catch (error) {
  if (error instanceof InvalidInputError) {
    console.log(error.message); // Not a phone number: "303-555"
  }
}
```

## Data

The data comes from public sources. This part names them, and says what the data does not have.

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

What the data does not have:

- **A location for every area code.** Two towns in a country can have the same name. When it is not clear which one a source
  means, the record has the name and no location.
- **Area codes that nobody can use yet,** in the countries with country code 1.
- **States of the Caribbean countries** with country code 1.

A GitHub workflow builds the data again every week. A change that removes no area code and changes at most 10% of the
records is released once every check passes. Any other change is reviewed first.
[CONTRIBUTING.md](https://github.com/BlueRival/areacodes/blob/main/CONTRIBUTING.md#data-update) says how the update
works.

## Deprecated functions

`get()` and `all()` still work, and version 3 removes them. They give the same lists as `find()`:

| Old                            | New                                       |
| ------------------------------ | ----------------------------------------- |
| `get('20')`                    | `find({ areaCode: '20' })`                |
| `get('20', { country: 'GB' })` | `find({ areaCode: '20', country: 'GB' })` |
| `all()`                        | `find({})`                                |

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
