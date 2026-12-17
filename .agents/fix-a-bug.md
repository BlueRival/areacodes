# Fix a bug

1. Open a GitHub issue with the call, its input, what it returned and what the README promises.
   Make a branch named `<issue>-<short name>` from `main`.
2. Write a test that repeats the bug: in `test/unit` for the library, `test/update` for the
   update, `test/release` for the release scripts. Run it and see it fail.
3. Fix the code until the test passes. If no line of `test/FEATURES.md` covered the promise,
   add one.
4. Run `npm run lint`, `npm run typecheck` and `npm test`.
5. Open the pull request with `change_scope: revision`. `release.md` says what happens next.
