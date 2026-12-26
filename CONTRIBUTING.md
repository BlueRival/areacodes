# Contributing to areacodes

Thank you for helping. This file says how to build and test areacodes, how the data is updated, and how a pull
request is approved, merged and released.

To report a vulnerability, do not open an issue. [SECURITY.md](SECURITY.md) says how to report
it privately.

Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

## In short

1. Fork the repository, and make a branch from `main`.
2. Run `npm ci`. You need the version of Node.js that `.nvmrc` names.
3. Write a test that fails, then change the code until it passes.
4. Run `npm run lint`, `npm run typecheck` and `npm test`. All three have to pass.
5. Open a pull request against `main`. Its template asks what users will notice and how large the change is.

An owner reviews it. After the merge, your change is on npm within minutes. The rest of this file has the details, for
when you need them.

## Build and test

Fork the repository on GitHub, make a branch from `main`, and open a pull request against
`main`.

- Work on areacodes with the latest LTS version of Node.js, which is Node.js 26 today. `.nvmrc`
  names it, so `nvm use` selects it. Lint, the type check, the build and the release run on
  that version only. Older versions are used for one thing: testing that areacodes still runs
  on them. `engines` in `package.json` says which versions those are. From the day a newer LTS
  version exists than the one `.nvmrc` names, every pull request fails until areacodes is moved
  to it. `.agents/add-a-node-line.md` says how.
- The source is TypeScript, in `src`. `npm run build` compiles it into `dist`, which is what the
  package publishes. `dist` is not in git. `src/data.ts` and `src/world.ts` are written by `npm run update` and are
  not edited by hand: see [Data update](#data-update).
- The update is in `update`, and the scripts in `bin` and `lint` are TypeScript too.
  Node.js runs them as they are, with no build before them.
- The published package has no dependencies, and stays that way.
- Run `npm run lint`, `npm run typecheck` and `npm test` before you open the pull request. A
  commit formats the files with Prettier, and runs the first two. The pull request runs all three
  again on Node.js 26, with `npm run format:check`, which fails on a file Prettier would change,
  and runs the tests on each older version Node.js still supports, on Linux. Neither the operating system nor the
  processor can change whether areacodes works: the library is plain JavaScript held in memory, with no
  file system, processes, signals, paths, network or native code. So the tests run on Linux x64 only. No
  browser is tested, because areacodes does not claim browser support. `.github/pipeline.json` lists the
  commands and the versions.
- Add tests with your change. `npm test` fails when coverage is below 100% of lines, branches,
  functions and statements. The tests never reach the network: every source of the update is a
  mock. Where the tests are:
  - `test/unit`: the library.
  - `test/update`: the update, with mocks for every source.
  - `test/lint`: the lint rules of our own, and the check of the folder `site`.
  - `test/bin`: the scripts in `bin`.
  - `test/consumer`: the types as a user of the package sees them. `npm run typecheck:package`
    builds the package and checks them, once loaded with `require` and once with `import`. It
    checks them again with no `skipLibCheck`, with the current TypeScript and with the oldest
    version the README names, which `typescript-oldest` in `package.json` pins.
    `test/consumer/misuse` holds wrong uses of the package, each line marked
    `// does not compile:` and why. `lint/must-not-compile.mts` fails unless the compiler
    refuses each marked line and no other.
  - `test/real`: the real runs. The pull request packs the package as it is published,
    checks that it holds exactly the files `files` in `package.json` allows and every file
    `package.json` names, installs it as a user gets it, and loads it with `require` and
    with `import` on each supported version of Node.js. It also runs each example of the
    home page with that package: `test/real/examples.mts`. `npm run test:real` does the same
    on your machine, on your version of Node.js. Both run `test/real/run-package.sh`.
- The home page at https://bluerival.com/oss/areacodes is made from the folder `site`. The
  website reads it from `main` every day. Its format is described in `docs/oss-project-page.md`
  of the repository BlueRival/website. `lint/site.mts` checks the folder against each rule of
  that format that the folder alone can break, so `npm test` fails on a folder the website
  would refuse. Each `javascript` code block in `site/pages/overview/examples` is a program,
  and its lines that start with `// ` are what it prints. A pull request fails when a program
  prints anything else. The map and the counts on the page are made from the data by
  `npm run update`, and by `npm run page` with no update; `npm test` fails when they differ from
  it. The outline of the land on the map is `update/outline.mts`, made by `npm run outline` from
  the public domain maps of Natural Earth; the top of `bin/outline.mts` names the files.
- The codes of the states and provinces are in `update/iso-3166-2.json`, made by `npm run iso-codes` from Wikidata.
  Anyone can edit Wikidata, so the weekly update does not run it: run it by hand, and read the change.
- `npm run metrics` measures the health of the project and prints each value next to the one
  in `metrics.json`:
  - line and branch coverage, the test count and the run time of the tests;
  - the size of the package, against its ceiling, and of its compiled code without the data
    (`dist/data.js`);
  - the time of each hot path, from `npm run bench`: `lookup` of a phone number, `find`
    with a query, and `nearest` to a point;
  - lint diagnostics and open vulnerabilities (`npm audit`);
  - the OpenSSF Scorecard score;
  - the minutes from the merge of the latest release into `main` to that version being on
    npm.

  It fails when coverage is lower,
  when there are more lint diagnostics or vulnerabilities, when a hot path is more than 25%
  slower than in the latest release, or when the package is larger than its ceiling. The
  time of a hot path depends on the machine, so `npm run metrics` downloads the latest
  release from npm and runs the benchmark on the build and on the release in turns, three
  times each, on the same machine, and keeps the fastest run of each. The recorded times
  are records only. The size of the package may grow with features, fixes and the weekly
  data, up to the ceiling: 125% of the median size of the comparable packages that
  `metrics.json` names, each with why it compares. Sizes are npm's unpacked size. The list is
  checked again at each major release and when areacodes adds a feature those packages
  lack. The run time of the tests, the Scorecard score and the release time are reported only. When a value
  changed, run `npm run metrics -- --update` and commit `metrics.json`; a pull request that
  records a worse value gives the value before and after, and an owner approves it for that one case. The pull request runs it on Node.js 26.

- A change that adds or changes a promise of the README adds or changes its line in
  `test/FEATURES.md`, with the test that checks it.
- `npm run bench` measures the speed of the library on your machine.
- Code style and patterns must conform to `.oxlintrc.json` and to Prettier. The lint covers
  every JavaScript and TypeScript file, and limits how long, how branched and how hard to
  follow a function in `src`, `update`, `lint` and `bin` may be. The lint
  rules of our own are in `lint/rules.mts`. `npm run lint` builds the package first.
- No `any`, no `unknown`, no type assertion, no `!` after a value, and no function that calls
  itself. `npm run lint` fails on each of them.
- No comment that switches a lint rule or the type check off for the code next to it, such as
  `// oxlint-disable-next-line` or `// @ts-ignore`. `npm run lint` fails on each of them. A rule
  changes only in `.oxlintrc.json` or `tsconfig.json`.

## Data update

The sources of the data are listed in [Data](README.md#data) in the README.

Every week a GitHub workflow runs the update. When the data changed, it opens a pull request
with the new data, the web page's map and counts drawn from it, and the summary of the change, and merging that pull request publishes a new revision.

An update that removes no area code and changes at most 10% of the records is safe. The
code that makes it was approved when it was merged, so it needs no new approval: the
release bot puts it in the release queue, which merges it once every required check passes.

Any other update opens as a draft. An owner or a release manager compares the summary with the
sources, and when the change is right, marks the pull request ready and approves it as internal work
(see [Who may approve](#who-may-approve)). When the change is wrong, the fix goes into `update/` with a test, and the next
run builds the data again.

An update stops when a source does not answer, or when it finds a value it does not know, for
example a new column or a new type of code. It then opens no pull request, and the failed run
of the Update workflow names what it did not know. The fix goes into `update/` with a test in
`test/update`, and the update runs again by hand: Actions, Update, Run workflow, or
`gh workflow run update.yml`. The addresses of the sources and the share of records a safe update may change are in `update/config.json`.

## Releases

Every change reaches `main` through a pull request, and every merged pull request is a release on npm, under the tag
`latest`.

### Who may approve

Anyone may clone or fork this repository, open a pull request, and review one. Nothing merges into `main` without an
approval by someone who may give it. The release bot does the merging.

| Role               | Who                                                                                  | May approve                                                       |
| ------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Owner              | The organization's admins, the `maintainers` team                                    | Anything: their own work, internal work, and work from the public |
| Release manager    | Named by the owners, and a personal AI agent directed by an owner or release manager | Their own work and internal work, never work from the public      |
| Internal developer | The organization's other engineers                                                   | Nothing                                                           |
| Public developer   | Everyone else                                                                        | Nothing                                                           |

- An approval is an approving review of the head commit, or the label `release`. The label is how owners and release
  managers approve their own work, because GitHub does not let an author approve their own pull request. It does not
  count on a pull request from a fork. A push after the approval needs a new one.
- Owners and release managers approve their own finished work and internal work without asking anyone.
- A pull request from the public, or from an unknown source, waits for an owner. A release manager or an AI agent
  reviews it and comments, and never approves, labels or merges it.
- A pull request from Dependabot is internal work. Whoever approves it first checks that only versions change, and
  that each pinned commit is the one of the release it names.
- A safe [data update](#data-update) needs no new approval. The release bot admits it only when the bot itself opened,
  pushed and labeled it.
- The release queue checks the role of the account at that moment. Until
  [issue 49 of the shared workflow](https://github.com/BlueRival/.github-oss/issues/49) is done, it accepts only
  accounts with the admin role. An AI agent works through the account of the person who directs it.

### Nobody bypasses a test

- Nothing merges into `main`, or into a `main_v<major>` branch, past a required test or check that failed, was skipped
  or did not run. This holds for every role, and for the release bot, which merges only through pull requests.
  An outage of SonarQube Cloud or Socket has its own rule: see step 4 below.
- Only an owner approves skipping a test, or an exception to one. The approval covers that one case, and is written on
  the pull request.
- The release tests that a merge starts are never disabled or bypassed, not even by an owner. The one exception is a
  release that is stuck, or a circular dependency that cannot be solved with the test on: an owner approves that one
  case in writing, and the test is on again right after it.

### From a pull request to npm

`CHANGELOG.md` has the entries of every version. Each GitHub release has the package exactly as npm has it, with its build provenance signed through Sigstore: which workflow built it, from which commit. The shared workflow signs, so to check a package:
`gh attestation verify areacodes-<version>.tgz --repo BlueRival/areacodes --signer-repo BlueRival/.github-oss`.

The steps are in the workflow that BlueRival's open-source projects share, https://github.com/BlueRival/.github-oss.
`.github/pipeline.json` holds what is particular to areacodes, and `.github/workflows/release.yml` names the exact
commit of the shared workflow that areacodes uses.

1. The pull request description has one line that states the scope of the change:
   - `change_scope: revision` for a fix, a data update, or a change users do not notice. 1.2.3 becomes
     1.2.4.
   - `change_scope: minor` for a new feature that keeps existing code working. 1.2.3 becomes 1.3.0.
   - `change_scope: major` for a change that can break existing code. 1.2.3 becomes 2.0.0.
2. The description has a section `## Change log`: a list with one item for each thing a user of areacodes would notice. A
   change with nothing for users has one item that starts with `Internal:`. A description without the section, or
   with an empty one, fails the check `Description`.
3. A pull request, other than a safe [data update](#data-update), enters the release queue only on an
   approval of its current head commit by someone who may give it: see [Who may approve](#who-may-approve). Passing
   checks alone never merge anything. Pull requests are merged one at a time, in the order they were
   approved. At its turn, the queue puts the branch on top of `main` as it is then, and adds one commit last. That
   commit sets the version in `package.json` and `package-lock.json`, and writes the release, with its version, the
   day and those items, at the top of `CHANGELOG.md` and of `site/pages/overview/history.md`, the release history of
   the home page. Do not set the version or write those two files by hand. When the branch does not apply on `main`,
   the queue says so on the pull request and moves on: rebase the branch on `main`, push, and approve it again.

4. Lint and the type check run on the latest LTS version of Node.js. The tests run on each supported version, on Linux
   x64. So does a real run: the package is built and packed once, on the latest LTS version, as it is published. That
   one package is then installed and run on each supported version. Every check has to pass before the merge: lint, the
   type check, the tests, the real runs, CodeQL, SonarQube Cloud, Socket, the dependency review and npm audit. When the
   service of SonarQube Cloud or Socket is down, the queue merges without its result, and opens an issue to read it
   later. The summary of the run says how long the checks took, against the limit in `.github/pipeline.json`. Over the
   limit is a warning, not a failure.
5. The queue marks that commit with the checks `Version` and `Outside checks`, which only the queue sets, waits until
   the required checks pass, and the release bot merges the pull request. Only then does the next pull request get its
   turn. Two rule sets guard `main`. The rule set `main` requires every check, so nothing reaches `main` outside the
   queue. The rule set `main review` requires a review from a code owner (`.github/CODEOWNERS`); the release bot may
   skip that one rule, on a pull request only, because an approval already let the pull request into the queue. A
   failed check, or a push to the branch, ends the turn; the pull request needs a new approval. A check that failed
   before that new approval is run again once, and the new result counts. The queue never runs code from the pull
   request. It cannot push to a fork, so for a pull request from a fork it pushes the approved commit, with its version
   commit, to the branch `fork/<number>` of this repository, merges a pull request from that branch, and closes the
   fork's pull request with a link to it.
6. Merging tags the commit `v<version>`, and the tag publishes the package to npm and creates the GitHub release. The
   release packs the package from the tag, and publishes it only when it is the same, byte for byte, as the one the
   real runs installed. Releases run one at a time, in the order of their tags. When GitHub cancels a job because no
   runner took it, the failed jobs run again, up to 3 attempts in all. A release that fails for any other reason opens
   an issue, and is run again by hand: Actions, Release, Run workflow, or `gh workflow run release.yml -f tag=v<version>`.
   A release finishes only once npm shows its version.
   A release publishes nothing unless:
   - the tagged commit is the merge commit of a pull request into `main`, or into `main_v<major>` for an older major
     line, and that branch's history holds it. Only the release bot may create, move or delete a `v*` tag;
   - its version follows the highest version on npm below it by one step, and no higher version of its major line is
     on npm. So versions reach npm in order, and none is skipped.

   A version of an older major line is published under the npm tag `latest-<major>`, so `latest` stays on the newest
   line. Once the package is on npm, the release asks bluerival.com to deploy, so the home page shows
   the new version within minutes.

A pull request from Dependabot needs no scope line and no change log. It counts as a revision, and its one change log
item is `Internal:` followed by its title. It is approved as internal work.

The weekly data update (see [Data update](#data-update)) opens its pull request with `change_scope: revision` and one change log item.
A safe update enters the queue by itself. An update that the limits of `update/config.json` do not allow opens as a
draft, and is approved as internal work.
