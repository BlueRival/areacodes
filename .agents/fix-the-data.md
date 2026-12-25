# Fix the data

`src/data.ts` (country code 1) and `src/world.ts` (every other country) are never edited by hand. The data changes only through `npm run update`, so a fix
is a fix of the update in `update/`. CONTRIBUTING.md, "Data update", says how the update works.

1. Open a GitHub issue with the area code, what areacodes returns, and the published source that
   shows the right value. Make a branch named `<issue>-<short name>` from `main`.
2. Find the step of `update/` that produced the wrong value. Write a test in `test/update` with a
   mock of the source that repeats it. Run it and see it fail.
3. Fix the step until the test passes. When the fix is a setting, such as the address of a
   source or the share of records an update may change, it goes into `update/config.json`.
4. Run `npm run update` to build both files again, and check the area code in the result.
5. Open the pull request with `change_scope: revision`.

When the weekly update stopped, the failed run of the Update workflow names the value it did not
know. Fix it the same way, then run the update again by hand: `gh workflow run update.yml`.

When an update waits as a draft pull request, compare its summary with the sources. When the change is
right, mark it ready and approve it as internal work (`release.md`). When it is wrong, close it and fix the update as above.
