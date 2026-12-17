# Add or drop a Node.js line

areacodes supports every Node.js line that the Node.js project still maintains
(https://github.com/nodejs/Release). README.md, "Contribute", says how the versions are used.

When a new LTS line is released, the real runs of every pull request fail until areacodes moves
to it. Open a GitHub issue and a branch named `<issue>-<short name>`, then follow the steps in
the comment at the top of `.github/workflows/ci.yml`. Add the line to the `node` lists of
`ci.yml` and `real.yml`, and add every new check to the required checks of the `main` rule set,
the macOS ones too.

When a line reaches its end of life:

1. Remove it from the `node` lists of `ci.yml` and `real.yml`, and its checks from the required
   checks of the `main` rule set.
2. Raise `engines` in `package.json` to the oldest line still maintained, and the oldest
   versions in the `node` lists with it.
3. Open the pull request with `change_scope: major`, because users on the dropped line can no
   longer install the new version.
