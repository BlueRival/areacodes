# Contributing to areacodes

Thank you for helping. How to build areacodes and test it is in the README;
how a pull request is approved, merged and released is below.

- [Contribute](README.md#contribute): the Node.js version, the build, the tests, coverage and
  code style.
- [Data](README.md#data): where the area codes come from, and how the weekly update works.
  `src/data.ts` is written by `npm run update` only.

To report a vulnerability, do not open an issue. [SECURITY.md](SECURITY.md) says how to report
it privately.

Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Releases

Every change reaches `main` through a pull request, and every merged pull request is a release on npm, under the tag
`latest`.

Who may merge: anyone may clone or fork this repository, open a pull request, and review one. Only an organization
admin decides what merges into `main`, and the release bot does the merging.

- A pull request from anyone outside the `owners` team merges only after an admin approves its current head commit,
  in person. An agent may review it and comment; it never approves it.
- GitHub does not let an author approve their own pull request. An admin puts their own pull request in the release
  queue with the label `release`, or by running the queue by hand.
- The release queue admits a pull request only on one of those approvals, checked against the admin role at that
  moment. The write role is not enough, and the bot never admits its own work.
- The bot merges through a bypass that works only on pull requests: it never pushes to `main`, and it never merges
  past a failing or missing check.

Each GitHub release has the entries of its version from `CHANGELOG.md` as its notes, and the package exactly as npm
has it, with its build provenance signed through Sigstore: which workflow built it, from which commit. To check that a package was built by the release workflow of this repository:
`gh attestation verify areacodes-<version>.tgz --repo BlueRival/areacodes`.

1. The pull request description has one line that states the scope of the change:
   - `change_scope: revision` for a fix, a data update, or a change users do not notice. 1.2.3 becomes
     1.2.4.
   - `change_scope: minor` for a new feature that keeps existing code working. 1.2.3 becomes 1.3.0.
   - `change_scope: major` for a change that can break existing code. 1.2.3 becomes 2.0.0.
2. The description has a section `## Change log`: a list with one item for each thing a user of areacodes would notice. A
   change with nothing for users has one item that starts with `Internal:`. A description without the section, or
   with an empty one, fails the Change log check, which also shows the version a merge now would get.
3. A pull request enters the release queue only when an admin approves its current head commit. Passing checks alone
   never merge anything. An admin approves a pull request in one of three ways:
   - an approving review on GitHub;
   - the label `release`, for a pull request the admin opened, because GitHub does not let the author of a pull
     request approve it;
   - Actions, Release queue, Run workflow, or `gh workflow run release-queue.yml -f pull_request=<number>`.

   A push after the approval needs a new approval. Pull requests are merged one at a time, in the order they were
   approved. At its turn, the queue puts the branch on top of `main` as it is then, and adds one commit last. That
   commit sets the version in `package.json` and `package-lock.json`, and writes the release, with its version, the
   day and those items, at the top of `CHANGELOG.md` and of `site/pages/overview/history.md`, the release history of
   the home page. Do not set the version or write those two files by hand. When the branch does not apply on `main`,
   the queue says so on the pull request and moves on: rebase the branch on `main`, push, and approve it again.

4. Lint and the type check run on the latest LTS version of Node.js. The tests run on each supported version, on Linux
   x64. So does a real run: the package is built and packed once, on the latest LTS version, as it is published. That
   one package is then installed and run on each supported version. Every check that a pull request runs has to pass before the merge: lint, the type
   check, the tests, the real runs, CodeQL, the dependency review and npm audit. Before the package is published, the
   release packs it from the tag. When the tag has the same code as the commit whose checks passed, and the package
   is the same, byte for byte, as the one those real runs installed, that package is published. Otherwise the real
   runs are repeated with the package built from the tag. The last job of CI writes into the summary of the
   run how long the run took, against the limit in `.github/test-time.json`. Over the limit is a warning, not a
   failure.
5. The queue marks that commit with the check `Version`, waits until the required checks pass, and the release bot
   merges the pull request. Only then does the next pull request get its turn. Two rule sets guard `main`. The rule
   set `main` requires every check, `Version` among them, which only the queue sets, so nothing reaches `main` outside
   the queue. The rule set `main review` requires a review from a code owner (`.github/CODEOWNERS`); the release bot
   may skip that one rule, on a pull request only, because the admin's approval let the pull request into the queue. A
   failed check, or a push to the branch, ends the turn; the pull request needs a new approval. The queue runs its own
   code from `main` only, never code from the pull request. The queue cannot push to a fork, so for a pull request
   from a fork it pushes the approved commit, with its version commit, to the branch `fork/<number>` of this
   repository, merges a pull request from that branch, and closes the fork's pull request with a link to it.
6. Merging tags the commit `v<version>`, and the tag publishes the package to npm and creates the GitHub release.
   Releases run one at a time, in the order of their tags. When GitHub cancels a job of a release or of CI because no
   runner took it, the Re-run workflow runs the failed jobs again, up to 3 attempts of the run in all. A release that
   fails for any other reason is run again by hand: Actions, Release, Run workflow, or
   `gh workflow run release.yml -f tag=v<version>`. A release finishes only once npm shows its version.
   A release publishes nothing unless:
   - the tagged commit is the merge commit of a pull request into `main`, or into `main_v<major>` for an older major
     line, and that branch's history holds it. Only the release bot may create, move or delete a `v*` tag;
   - its version follows the highest version on npm below it by one step, and no higher version of its major line is
     on npm. So versions reach npm in order, and none is skipped.

   A version of an older major line is published under the npm tag `latest-<major>`, so `latest` stays on the newest
   line. Once the package is on npm, the release asks bluerival.com to deploy, so the home page shows
   the new version within minutes.

A pull request from Dependabot needs no scope line and no change log. It counts as a revision, and its one change log
item is `Internal:` followed by its title. Like every pull request, it waits for an admin's approval.

The weekly data update (see "Data" in README.md) opens its pull request with `change_scope: revision` and one change log item.
Like every pull request, it waits for an admin's approval. An update that the limits of `update/config.json` do not
allow opens as a draft.
