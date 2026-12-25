# areacodes

The home page of this package is https://bluerival.com/oss/areacodes. package.json `homepage` points to it.

## Always

- Node.js 26 for development (`.nvmrc`). The package supports every Node.js line the Node.js project still
  maintains; `engines` names the oldest one.
- `npm run lint`, `npm run typecheck` and `npm test` must pass before a commit. The pre-commit hook runs them.
- The published library has no runtime dependencies.
- Tests never reach the network.
- Test first: write the test, see it fail, then make it pass. Coverage stays at 100%, and the time CI takes stays
  under `testTimeMinutes` in `.github/pipeline.json`.
- No `any`, no `unknown`, no type assertion, no `!` after a value, no function that calls itself, and no comment that
  switches a lint rule or the type check off. A lint rule changes only in `.oxlintrc.json`.
- Code returns new values and does not change its inputs. Side effects stay at the edges: the files and the network
  of `update/` and `bin/`.
- `src/data.ts` and `src/world.ts` are written only by `npm run update`, never by hand.
- One GitHub issue per piece of work. The branch is named `<issue>-<short name>`, and commit messages start with the
  issue number, for example `#9 ...`.
- Every pull request has exactly one `change_scope:` line (`revision`, `minor` or `major`) and a `## Change log`
  section. Never set the version in `package.json` or write `CHANGELOG.md` by hand: the release queue does both.
- An AI agent directed by an owner or a release manager is a release manager. It approves its own finished work and
  internal work, Dependabot's included, with the label `release`, without asking. It never approves, labels or merges
  a pull request from the public: it reviews and comments, and an owner decides (CONTRIBUTING.md, "Who may approve").
- Nobody bypasses a test, in any role. Only an owner approves skipping one, case by case.
- Text that users read (README, messages, errors) is plain and direct, in plain ASCII.

## Read before the work

| Read                                          | When                                                                                                     |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| CONTRIBUTING.md, "Build and test"             | Changing code, tests, lint rules, the build, or the Node.js versions.                                    |
| CONTRIBUTING.md, "Releases"                   | Opening or merging a pull request, or when a release or a check fails.                                   |
| CONTRIBUTING.md, "Data update", and `update/` | Changing the update, its sources, or `update/config.json`, or reviewing an update that waits as a draft. |
| `test/FEATURES.md`                            | Adding or changing anything the README promises: each promise names its test.                            |
| `.github/workflows/<name>.yml`                | Changing a workflow: the comment at its top says what it does and why.                                   |
| SECURITY.md                                   | Handling a report of a vulnerability.                                                                    |
| `.agents/index.md`                            | Adding a feature, fixing a bug or the data, adding or dropping a Node.js line, or releasing.             |
