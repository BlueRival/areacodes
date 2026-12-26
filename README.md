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

New to phone numbers and area codes? Read [Phone numbers in one minute](#phone-numbers-in-one-minute) first.

- **Works worldwide:** it knows every country, and about 17,500 area codes.
- **Reads what people type:** spaces, dashes, dots, brackets, extensions, and words such as `1-800-FLOWERS`.
- **Fast:** a lookup takes less than a microsecond.
- **Current:** we check for new area codes every week.
- **Light:** it installs no other packages. TypeScript types are included.

<br clear="right">

## Install

```sh
npm install areacodes
```

You need Node.js 22.18.0 or newer. If you use TypeScript, you need version 4.7 or newer.

## Which function do I need?

It depends on what you already have:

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

**`find`: you know the city, the state, the country or the area code.** For example, you show every area code of Colorado in a
list, or a user picks the area code `303` and you show which city that is. It does not read phone numbers: use `lookup` for
those.

```typescript
await find({ country: 'US', region: 'CO' }); // 303, 719, 720, 748, 970 and 983
await find({ countryCode: '1', areaCode: '303' }); // Denver
```

**`nearest`: you know where something is, but not what the area codes there are.** For example, you have the coordinates
of a store and want to offer it a local phone number. `find` with the name of the city gives only that city. `nearest` also
gives the area codes of the towns around it, and the distance to each one.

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

**For some numbers, areacodes cannot tell you the city:**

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

All other examples on this page are the same in TypeScript and JavaScript. In CommonJS, put `await`
inside an `async` function.

Write `await` in front of every call. You always get a list, and the list is empty when we found nothing.

If you prefer one name, write `import areaCodes from 'areacodes'`, and then `areaCodes.lookup(...)`. An app can mix `import` and
`require`.

In TypeScript, you can import these types for your own variables and functions:

| Type                                       | Use it for                                             |
| ------------------------------------------ | ------------------------------------------------------ |
| `AreaCode`                                 | One item that `lookup` or `find` gives you             |
| `Nearby`                                   | One item that `nearest` gives you                      |
| `LookupOptions`, `Query`, `NearestOptions` | The options you pass to `lookup`, `find` and `nearest` |
| `Location`                                 | A latitude and longitude                               |
| `AreaCodeType`                             | The four values of `type`, such as `'geographic'`      |

## lookup()

Where is this phone number from?

There are two ways to call `lookup()`. Which one you need depends on how the number is written.

```typescript
// The number starts with a plus sign: it already has its country code.
await lookup('+44 20 7946 0018');

// The number has no plus sign: say which country it was written in.
await lookup('020 7946 0018', { country: 'GB' });
```

Both give you the same list, with one item in it:

```typescript
[
  {
    countryCode: '44', // the country code
    areaCode: '20', // the area code
    type: 'geographic', // this area code belongs to a place
    country: 'GB', // the United Kingdom, as a two-letter code
    region: 'ENG', // the state, province or similar, as a code
    regionName: 'England', // and its name
    city: 'London',
    location: { latitude: 51.50853, longitude: -0.12574 },
    overlays: [], // other area codes in the same place: London has none
  },
];
```

`country` is the two-letter code of a country, from the standard
[ISO 3166-1 alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). For example, `US` for the United States, `GB` for the United
Kingdom, `DE` for Germany.

**Which country do I pass?** The country of the person who typed the number. A form often has it already, in the address.
If you do not know it, ask for the number with a plus sign and the country code.

### What you get for different numbers

You pass in the first two columns, and get back the next three. A dash in a column you pass means that you leave it out. A
dash in a column you get means that the value is `undefined`.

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

Nearly always the list has one item. There are two other cases:

- **Two items or more:** a few countries share the same numbers. `+47 406 12 345` can be in Norway or in Svalbard, so you
  get one item for each. They are in alphabetical order, so the first one is not a better guess than the others.
- **No items:** the number starts with country code 1, and its area code is not in use, such as `999`.

```typescript
const [place] = await lookup(number, { country: 'US' });

if (place === undefined) {
  // there is no such area code
} else if (place.city === undefined) {
  // We do not know the city. Use place.country. For a toll-free number that is undefined too.
} else {
  // use place.city
}
```

### When the number is wrong

`lookup()` throws an [`InvalidInputError`](#invalidinputerror) when it cannot read the number:

| You pass: number | You pass: `country` | What is wrong                                                    |
| ---------------- | ------------------- | ---------------------------------------------------------------- |
| `hello`          | `US`                | It is not a phone number.                                        |
| `303-555`        | `US`                | It has too few digits for a number in the United States.         |
| `303 555 0100`   | -                   | It has no plus sign, and you did not say in which country it is. |

`lookup()` does not check whether a number is in use. It also does not tell you whether a number is a mobile number. If you need that, use Google's [libphonenumber](https://github.com/google/libphonenumber). Both read
numbers in the same way.

## What you get back

`lookup()` and `find()` give you a list of items like the one for London above. Each item is an area code and its place, or a
country as a whole. `nearest()` gives you the same items, each with its distance.

| Field         | What it is                                                                                                                                                          | London                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `country`     | The two-letter code of the country                                                                                                                                  | `'GB'`                                        |
| `regionName`  | The state, province or similar                                                                                                                                      | `'England'`                                   |
| `region`      | A short code for it, such as `'CO'` for Colorado                                                                                                                    | `'ENG'`                                       |
| `city`        | The largest city that uses this area code. Smaller towns around it often use the same one                                                                           | `'London'`                                    |
| `location`    | The middle of the area that uses this code. It is not where the phone is                                                                                            | `{ latitude: 51.50853, longitude: -0.12574 }` |
| `areaCode`    | The area code                                                                                                                                                       | `'20'`                                        |
| `countryCode` | The country code, without the plus sign                                                                                                                             | `'44'`                                        |
| `type`        | Whether the number belongs to a place. The four values are below                                                                                                    | `'geographic'`                                |
| `overlays`    | Other area codes for the same place. When a city runs out of numbers, it gets another area code: Denver has 303, 720 and 983. We know these only for country code 1 | `[]`                                          |

| `type`             | What it means                                                                                        | What you can use        |
| ------------------ | ---------------------------------------------------------------------------------------------------- | ----------------------- |
| `'geographic'`     | The area code belongs to a place                                                                     | Country, state and city |
| `'country'`        | We know only the country: it has no area codes, or this number has none, such as most mobile numbers | Country                 |
| `'toll-free'`      | The person who calls does not pay, as with 800 numbers in the United States                          | No place                |
| `'non-geographic'` | A special number, such as a 900 number, where the caller pays extra                                  | No place                |

**Every field except `countryCode`, `type` and `overlays` can be `undefined`,** so check before you use it. We leave out what we
do not know, and never fill in a guess. About 9 of 10 area codes have a city, and 3 of 4 have a location.

Codes are text and not numbers, because some start with a zero that counts: Rome is `'06'`. You cannot change the items,
because every caller gets the same ones. Copy an item if you want to change it: `{ ...place }`.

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

Give one field or several. With several, you get only the area codes for which all of them are true. The items in the list are
described under [What you get back](#what-you-get-back).

| Field         | What to give                                                                                                                                      | Example       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `areaCode`    | The area code, without the `0` that people write in front of it. Many countries can have the same one                                             | `'20'`        |
| `country`     | The two-letter code of the country. Puerto Rico, Guam and the other US territories have their own, such as `'PR'`, and are also found with `'US'` | `'US'`        |
| `region`      | The code of the state or province. Give `country` too, because other countries use the same codes                                                 | `'CO'`        |
| `city`        | The name of the city, in upper or lower case. It works for the largest city of an area code only, so a small town may give an empty list          | `'toronto'`   |
| `countryCode` | The country code. Countries can share one: `'1'` gives the United States, Canada and many countries of the Caribbean                              | `'1'`         |
| `type`        | One of the four [values of `type`](#what-you-get-back)                                                                                            | `'toll-free'` |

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

- `distanceKm` is the distance in kilometers from your point to the middle of the area with that code.
- `limit` is how many area codes you want. Without it, you get every area code in the world, sorted by distance, which is much
  slower.
- You can narrow the search with the fields of [`find`](#find). Here, `country: 'CA'` leaves out the United States.
- 1 in 4 area codes has no known location, so `nearest()` cannot find it.
- For a country without area codes, such as Singapore, you get the country itself.
- You get an [`InvalidInputError`](#invalidinputerror) when the latitude is not between -90 and 90, when the longitude is not
  between -180 and 180, or when `limit` is less than 1 or not a whole number.

## InvalidInputError

You get this error when a phone number, a country, a point or a `limit` is wrong. Catch it when the value comes from a user,
and ask them to correct it. `message` is written for you and your logs, not for your users.

```typescript
try {
  await lookup('303-555', { country: 'US' });
} catch (error) {
  if (error instanceof InvalidInputError) {
    console.log(error.message); // Not a phone number: "303-555"
  }
}
```

## Where the data comes from

You need this section only to check our sources, or to list the licenses of the software you ship.

| What                                                        | For which countries        | Source                                                                                                                                            | License                                                   |
| ----------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Area codes, and the towns that use each one                 | The US and its territories | [NANPA](https://www.nanpa.com), which assigns the area codes of country code 1                                                                    | Public reports                                            |
| Towns that use each area code                               | Canada                     | [Canadian Numbering Administrator](https://www.cnac.ca)                                                                                           | Public reports                                            |
| Area codes                                                  | Canada and the Caribbean   | [NANPA](https://www.nanpa.com)                                                                                                                    | Public reports                                            |
| Area codes, their towns, and how people write phone numbers | All other countries        | [libphonenumber](https://github.com/google/libphonenumber) by Google, Copyright The Libphonenumber Authors. We changed the data into our own form | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) |
| Codes of states and provinces                               | All other countries        | [Wikidata](https://www.wikidata.org)                                                                                                              | CC0                                                       |
| Names, coordinates and populations of towns                 | All countries              | [GeoNames](https://www.geonames.org)                                                                                                              | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Every week we download the sources again. When something changed, we publish a new version of areacodes.
Run `npm update areacodes` to install it. A person checks the change first when an area code disappears, or when
more than 10% of the data is different.

Three things are missing from the data:

- **Coordinates for 1 in 4 area codes.** Many countries have several towns with the same name. When we cannot tell which one is
  meant, you get the name of the town without coordinates.
- **Area codes that are planned but not in use yet** in the United States, Canada and the Caribbean.
- **States and provinces of the Caribbean countries.** You get the country and the city.

## Upgrade from version 0

Version 0 had a class and callbacks. Version 2 has functions, and you write `await` in front of them.

```javascript
// Version 0
const AreaCodes = require('areacodes');
const areaCodes = new AreaCodes();
areaCodes.get('303-555-1234', (error, place) => {});
areaCodes.getAll((error, places) => {});

// Version 2
const { lookup, find } = require('areacodes');
const [place] = await lookup('303-555-1234', { country: 'US' });
const places = await find({ countryCode: '1' });
```

| In version 0                                             | In version 2                                                   |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| `place.state` is `'Colorado'`                            | `place.regionName` is `'Colorado'`                             |
| `place.stateCode` is `'CO'`                              | `place.region` is `'CO'`                                       |
| `place.type` is `'local'`                                | `place.type` is `'geographic'`                                 |
| `getAll()` gives an object with a key for each area code | `find()` gives a list, and each item has its own `areaCode`    |
| The error `'phone number not valid'`                     | `lookup()` throws an [`InvalidInputError`](#invalidinputerror) |
| The error `'not found'`                                  | No error: the list is empty, so `place` is `undefined`         |

## Which versions get fixes

Only version 2 gets fixes and new area codes. If you use an older version, upgrade.

## Contribute

[CONTRIBUTING.md](https://github.com/BlueRival/areacodes/blob/main/CONTRIBUTING.md) shows how to run the tests and send us a
change. Found a wrong city or area code? [Open an issue](https://github.com/BlueRival/areacodes/issues/new) with the phone
number and what you expected. Use a made-up number that ends in `0100`, not a real person's.

## Security

Found a security problem? Please do not open an issue, because everyone can read it.
[SECURITY.md](https://github.com/BlueRival/areacodes/blob/main/SECURITY.md) shows how to tell us in private.

## License

Our code is [MIT](https://github.com/BlueRival/areacodes/blob/main/LICENSE). The data has the licenses listed under
[Where the data comes from](#where-the-data-comes-from). The license of libphonenumber is in the package, in
`licenses/libphonenumber.txt`.
