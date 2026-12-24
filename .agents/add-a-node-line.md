# Add or drop a Node.js line

areacodes supports every Node.js line that the Node.js project still maintains
(https://github.com/nodejs/Release). CONTRIBUTING.md, "Build and test", says how the versions are used.

When a new LTS line is released, the job Build of every pull request fails until areacodes moves
to it. Open a GitHub issue and a branch named `<issue>-<short name>`, then:

1. Set `.nvmrc` to the new line.
2. In `.github/pipeline.json`, add the line and its first version (`<line>.0.0`) to the lists `on`
   under `test` and `real`, and move `npm run metrics` to the new line, first in the list of `test`.
3. Open the pull request with `change_scope: revision`.

When a line reaches its end of life:

1. Remove it from the lists `on` in `.github/pipeline.json`.
2. Raise `engines` in `package.json` to the oldest line still maintained, and the oldest
   versions in those lists with it.
3. Open the pull request with `change_scope: major`, because users on the dropped line can no
   longer install the new version.

The branch rules stay as they are: they require one result, `Passed`, which covers every version
in the settings. The tests of the 24 line start at 24.3.0, because older versions print a warning
when they run a TypeScript file, which the tests of the scripts count as a fault. The real runs
use 24.0.0.
