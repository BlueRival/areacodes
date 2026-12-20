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
hundred, and answers in tens of microseconds. `npm run bench` measures them on your machine.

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

An update that waits for review opens as a draft pull request with the summary of the change.
A maintainer compares the summary with the sources, and marks the pull request ready when the
change is right; the release bot then merges it like any other. When the change is wrong, the
fix goes into `update/` with a test, and the next run builds the data again.

An update stops when a source does not answer, or when it finds a value it does not know, for
example a new column or a new type of code. It then opens no pull request, and the failed run
of the Update workflow names what it did not know. The fix goes into `update/` with a test in
`test/update`, and the update runs again by hand: Actions, Update, Run workflow, or
`gh workflow run update.yml`. The addresses of the sources and the share of records an update
may change and still merge by itself are in `update/config.json`.

## Contribute

Fork the repository on GitHub, make a branch from `main`, and open a pull request against
`main`.

- Work on areacodes with the latest LTS version of Node.js, which is Node.js 26 today. `.nvmrc`
  names it, so `nvm use` selects it. Lint, the type check, the build and the release run on
  that version only. Older versions are used for one thing: testing that areacodes still runs
  on them. `engines` in `package.json` says which versions those are. From the day a newer LTS
  version exists than the one `.nvmrc` names, every pull request fails until areacodes is moved
  to it. `.github/workflows/ci.yml` says how.
- The source is TypeScript, in `src`. `npm run build` compiles it into `dist`, which is what the
  package publishes. `dist` is not in git. `src/data.ts` is written by `npm run update` and is
  not edited by hand: see [Data](#data).
- The update is in `update`, and the scripts in `bin`, `lint` and `.github/scripts` are
  TypeScript too. Node.js runs them as they are, with no build before them. The scripts in
  `.github/scripts` do what [Releases](#releases) describes.
- The published package has no dependencies, and stays that way.
- Run `npm run lint`, `npm run typecheck` and `npm test` before you open the pull request. A
  commit runs them too. The pull request runs them again on Node.js 26, and runs the tests on
  each older version Node.js still supports, on Linux. Neither the operating system nor the
  processor can change what areacodes does, so the tests run on Linux x64 only; the comment
  at the top of `.github/workflows/ci.yml` says why.
- Add tests with your change. `npm test` fails when coverage is below 100% of lines, branches,
  functions and statements. The tests never reach the network: every source of the update is a
  mock. Where the tests are:
  - `test/unit`: the library.
  - `test/update`: the update, with mocks for every source.
  - `test/lint`: the lint rules of our own, and the check of the folder `site`.
  - `test/release`: the scripts of the release.
  - `test/bin`: the scripts in `bin`.
  - `test/consumer`: the types as a user of the package sees them. `npm run typecheck:package`
    builds the package and checks them, once loaded with `require` and once with `import`.
    `test/consumer/misuse` holds wrong uses of the package, each line marked
    `// does not compile:` and why. `lint/must-not-compile.mts` fails unless the compiler
    refuses each marked line and no other.
  - `test/real`: the real runs. The pull request packs the package as it is published,
    checks that it holds exactly the files `files` in `package.json` allows and every file
    `package.json` names, installs it as a user gets it, and loads it with `require` and
    with `import` on each supported version of Node.js. It also runs each example of the
    home page with that package: `test/real/examples.mts`.
- The home page at https://bluerival.com/oss/areacodes is made from the folder `site`. The
  website reads it from `main` every day. Its format is described in `docs/oss-project-page.md`
  of the repository BlueRival/website. `lint/site.mts` checks the folder against each rule of
  that format that the folder alone can break, so `npm test` fails on a folder the website
  would refuse. Each `javascript` code block in `site/pages/overview/examples` is a program,
  and its lines that start with `// ` are what it prints. A pull request fails when a program
  prints anything else.
- `npm run metrics` measures the health of the project and prints each value next to the one
  in `metrics.json`:
  - line and branch coverage, the test count and the run time of the tests;
  - the size of the package, and of its compiled code without the data (`dist/data.js`);
  - the time of each hot path, from `npm run bench`: `lookup` of a phone number, `find`
    with a query, and `nearest` to a point;
  - lint diagnostics and open vulnerabilities (`npm audit`);
  - the OpenSSF Scorecard score and the OpenSSF Best Practices percentage (0 until the
    project is registered);
  - the minutes from the merge of the latest release into `main` to that version being on
    npm.

  It fails when coverage, the Scorecard score or the Best Practices percentage is lower,
  when the compiled code without the data is larger, when there are more lint diagnostics or
  vulnerabilities, or when a hot path takes more than twice its recorded time. The margin
  covers the difference between machines; the recorded times are those of the pull
  request's run. The whole package grows with the data, which the weekly update changes, so
  its size is reported only, like the run time of the tests and the release time. When a
  value changed, run `npm run metrics -- --update` and commit `metrics.json`; a pull request
  that records a worse value says why. The pull request runs it on Node.js 26.

- A change that adds or changes a promise of this README adds or changes its line in
  `test/FEATURES.md`, with the test that checks it.
- `npm run bench` measures the speed of the library on your machine.
- Code style and patterns must conform to `.oxlintrc.json` and to Prettier. The lint covers
  every JavaScript and TypeScript file, and limits how long, how branched and how hard to
  follow a function in `src`, `update`, `lint`, `bin` and `.github/scripts` may be. The lint
  rules of our own are in `lint/rules.mts`. `npm run lint` builds the package first.
- No `any`, no `unknown`, no type assertion, no `!` after a value, and no function that calls
  itself. `npm run lint` fails on each of them.
- No comment that switches a lint rule or the type check off for the code next to it, such as
  `// oxlint-disable-next-line` or `// @ts-ignore`. `npm run lint` fails on each of them. A rule
  changes only in `.oxlintrc.json` or `tsconfig.json`.

### Releases

Every change reaches `main` through a pull request, and every merged pull request is a release
on npm, under the tag `latest`.

Each GitHub release has the package exactly as npm has it, with its build provenance signed
through Sigstore: which workflow built it, from which commit. To check that a package was built
by the release workflow of this repository:
`gh attestation verify areacodes-<version>.tgz --repo BlueRival/areacodes`.

1. The pull request description has one line that states the scope of the change:
   - `change_scope: revision` for a fix, a data update, or a change users do not notice. 1.2.3
     becomes 1.2.4.
   - `change_scope: minor` for a new feature that keeps existing code working. 1.2.3 becomes
     1.3.0.
   - `change_scope: major` for a change that can break existing code. 1.2.3 becomes 2.0.0.
2. The release bot adds a commit to the branch that sets that version in `package.json` and
   `package-lock.json`. Do not set the version by hand. In a pull request from a fork the bot
   cannot push, so there the author sets it, and a check says which version it must be.
3. Every check that the pull request runs has to pass before the merge: lint, the type check,
   the tests and the real runs on each supported version of Node.js, CodeQL, the dependency review and npm audit. The last job of CI
   writes into the summary of the run how long the run took, against the limit in
   `.github/test-time.json`.
4. The release bot approves the pull request and merges it as soon as the required checks pass.
   The rule set of `main` requires that approval. A draft waits until it is marked ready. A
   pull request from a fork is merged by a maintainer through the Merge workflow: Actions,
   Merge, Run workflow, or `gh workflow run merge.yml -f pull_request=<number>`.
5. Merging tags the commit `v<version>`, and the tag publishes the package to npm and creates
   the GitHub release. When the tag has the same code as the commit whose checks passed, and
   the package is the same, byte for byte, that package is published; otherwise the real runs
   on Linux are repeated first. Releases run one at a time, in the order of their tags, and a
   release finishes only once npm shows its version. When GitHub cancels a job of a release or
   of CI because no runner took it, the Re-run workflow runs the failed jobs again, up to 3
   attempts of the run in all. A release that fails for any other reason is run again by hand:
   Actions, Release, Run workflow, or `gh workflow run release.yml -f tag=v<version>`. If a
   higher version reached npm in the meantime, the release is published under the npm tag
   `previous`, and `latest` stays on the higher version. Once the package is on npm, the
   release asks bluerival.com to deploy, so the home page shows the new version within minutes.
6. Every other open pull request is rebuilt on the new `main` and gets its next version.

A pull request from Dependabot needs no scope line. It counts as a revision, and it is merged
and released by itself once every check passes.

## License

MIT
