# Change log

## 2.2.2 - 2027-01-01

- SECURITY.md says that version 0 is strictly for non-production use, and that all our software is used at your own risk and has no warranty.

## 2.2.1 - 2026-12-29

- The area code data is updated from its sources. change_scope: revision

## 2.2.0 - 2026-12-26

- Removed: `get()` and `all()`. Use `find({ areaCode: '20' })` and `find({})`, which give the same lists.
- Changed: the README, the text that code editors show, and the error messages explain things in plain words, with examples.

## 2.1.1 - 2026-12-26

- Fixed: `find()` and `nearest()` give the area codes of Puerto Rico, Guam, American Samoa, the Northern Mariana Islands and the U.S. Virgin Islands for their own `country`.
- Fixed: `nearest()` no longer lists one of these territories as a whole next to its area codes.
- Fixed: the city of the area codes 787 and 939 is San Juan.

## 2.1.0 - 2026-12-26

- Added: `find()` and `nearest()` search by `areaCode`.
- Deprecated: `get(code)` is `find({ areaCode: code })`, and `all()` is `find({})`. Both still work, and version 3 removes them.

## 2.0.4 - 2026-12-26

- Internal: the pre-commit hook runs the tests.

## 2.0.3 - 2026-12-26

- Internal: the text of the web page is clearer.

## 2.0.2 - 2026-12-26

- Changed: the README says which code sample is TypeScript and which is JavaScript.

## 2.0.1 - 2026-12-25

- Internal: the text of the web page follows the rules of the website, and a test checks it.

## 2.0.0 - 2026-12-25

- Added: the country codes and area codes of every country, about 17,500 area codes, and a record for each country.
- Added: `lookup()` reads the phone numbers of every country. The option `country` says where a number without a plus sign is dialed.
- Added: the field `countryCode` in every record and query, and the type `'country'`.
- Changed: `lookup()` and `get()` resolve to a list of records, empty when there is none. They resolved to one record or `undefined`.
- Changed: `lookup()` rejects a number that has neither a plus sign nor the option `country`.
- Changed: `find()`, `nearest()` and `all()` cover the whole world. Give `countryCode: '1'` for the area codes of version 1.
- Changed: `nearest()` with a limit is faster.

## 1.0.61 - 2026-12-24

- Internal: CONTRIBUTING.md says who may approve a pull request, and that nobody bypasses a test.

## 1.0.60 - 2026-12-24

- Internal: Update marked and oxlint, used only for development.

## 1.0.59 - 2026-12-24

- Internal: `CODEOWNERS` names the team that reviews every change by its new name.

## 1.0.58 - 2026-12-24

- Changed: a safe weekly update of the data is released as soon as its checks pass.

## 1.0.57 - 2026-12-24

- Fixed: The names on the map of the web page can be read on a phone.

## 1.0.56 - 2026-12-24

- Fixed: the location of an area code of islands, such as American Samoa, the Bahamas and Hawaii, is on land. It was the middle of its places, which can be in the sea.

## 1.0.55 - 2026-12-24

- Internal: The OpenSSF Best Practices badge and its metric are gone.

## 1.0.54 - 2026-12-24

- The map on the web page has a faint outline of the land, and shows Alaska, Hawaii, Guam and the Northern Mariana Islands, and American Samoa by name, each large enough to recognize.

## 1.0.53 - 2026-12-24

- Internal: The OpenSSF Scorecard score is reported and no longer stops a release.

## 1.0.52 - 2026-12-24

- Internal: Bump actions/create-github-app-token from 3.4.0 to 3.5.0

## 1.0.51 - 2026-12-24

- Internal: The data update reads a very long place name in a fraction of the time.

## 1.0.50 - 2026-12-24

- Fixed: the link to the North American Numbering Plan Administrator in the README.

## 1.0.49 - 2026-12-24

- Internal: The README shows the coverage, quality gate and OpenSSF Best Practices badges, and no longer the npm version and license badges.

## 1.0.48 - 2026-12-24

- Internal: The old release scripts and checks are gone. The shared workflow does their work.

## 1.0.47 - 2026-12-24

- Internal: Releases come from the workflow that BlueRival's open-source projects share.

## 1.0.46 - 2026-12-24

- The area code data is updated from its sources. change_scope: revision

## 1.0.45 - 2026-12-22

- Internal: Socket scans the dependency changes of every pull request.

## 1.0.44 - 2026-12-22

- The page on bluerival.com shows the badges of the README.

## 1.0.43 - 2026-12-22

- Internal: CI fails on a file that Prettier would change.

## 1.0.42 - 2026-12-21

- Internal: the data update keeps toll-free codes without a country when the source names one.

## 1.0.41 - 2026-12-21

- Internal: the data update accepts the whole numbering plan as the location of a non-geographic code.

## 1.0.40 - 2026-12-21

- The map on the web page shows every area code that has a place: also Alaska, Hawaii, Canada, Bermuda, the Caribbean and the islands of the Pacific.

## 1.0.39 - 2026-12-21

- Internal: the release queue runs again a check that failed before the pull request was admitted again, instead of dropping it.

## 1.0.38 - 2026-12-21

- `import` loads its own entry: each function, `InvalidInputError` and the types by name, and a default with the same functions. `import` and `require` share one copy of the package.

## 1.0.37 - 2026-12-21

- The README says which TypeScript versions the types need: 4.7 or newer. Every pull request checks it.

## 1.0.36 - 2026-12-21

- `npm run test:real` runs the real runs of the packed package on your machine.

## 1.0.35 - 2026-12-21

- The speed check runs the benchmark 9 times on each side, with samples sized from the warm-up, so a slow run on a busy machine no longer fails a build.

## 1.0.34 - 2026-12-21

- The README follows the layout of BlueRival's open-source projects, with an example for every function and a guide from version 0. How to build, test and update the data moved to CONTRIBUTING.md.

## 1.0.33 - 2026-12-21

- The README shows the Socket badge of the package.

## 1.0.32 - 2026-12-21

- Internal: each GitHub release lists the change log entries of its version.

## 1.0.31 - 2026-12-21

- Internal: only a merge into main is released, and releases reach npm in order with none skipped.

## 1.0.30 - 2026-12-21

- Internal: the speed check compares the build with the latest release on the same machine, so a slow CI runner no longer fails it.

## 1.0.29 - 2026-12-21

- Internal: Bump oxlint-tsgolint from 7.0.2009 to 7.1.2000

## 1.0.28 - 2026-12-21

- Internal: Bump typescript from 7.0.2 to 7.1.2

## 1.0.27 - 2026-12-21

- Internal: the release queue waits for GitHub to show its own commit before it calls the branch moved.

## 1.0.26 - 2026-12-21

- The package is half the size: 82 KB unpacked instead of 170 KB. The records it returns are unchanged.

## 1.0.25 - 2026-12-21

- Internal: the label `release` lets an admin's own pull request into the release queue again.

## 1.0.24 - 2026-12-21

- Internal: how a pull request is released is in CONTRIBUTING.md, so the package no longer ships it.

## 1.0.23 - 2026-12-21

- Internal: only an organization admin lets a pull request into the release queue, which sets the version and writes CHANGELOG.md.

## 1.0.0 - 2026-12-17

- Rewritten in TypeScript as an index held in memory, with no dependencies. Every function returns a promise.
- Look up the area code of a phone number, find area codes by state, province, city or type, sort them by distance
  from a point, or take the whole dataset.
- The data covers the whole North American Numbering Plan, built from public sources.
- Needs Node.js 22.18 or later.
