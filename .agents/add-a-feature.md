# Add a feature

1. Open a GitHub issue that says what the feature does for the user. Make a branch named
   `<issue>-<short name>` from `main`.
2. Write the README text for the feature first, under "Exports", its own section, or the table of records under "Usage". Add its line to
   `test/FEATURES.md`, naming the test that will check it.
3. Write that test in `test/unit`, run `npm test`, and see it fail.
4. Write the code in `src` until the test passes. The library gets no runtime dependency.
5. If the types a user sees changed, update `test/consumer` and run `npm run typecheck:package`.
6. Run `npm run lint`, `npm run typecheck` and `npm test`. Coverage stays at 100%.
7. Open the pull request with `change_scope: minor`, or `major` if existing code can break.
   `release.md` says what happens next.
