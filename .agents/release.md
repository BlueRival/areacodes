# Release

Every merged pull request is a release. CONTRIBUTING.md, "Releases", has the full path, and the comment
at the top of each workflow in `.github/workflows` says what that workflow does.

1. The pull request description has exactly one line `change_scope: revision`, `minor` or
   `major`. Never set the version in `package.json`: the release bot does.
2. The bot merges the pull request when every required check passes. A draft waits until it is
   marked ready.
3. The merge tags the commit, and the tag publishes to npm with provenance and creates the
   GitHub release. Check it with
   `gh attestation verify areacodes-<version>.tgz --repo BlueRival/areacodes`.
4. A job that no runner took is run again by the Re-run workflow. A release that failed for any
   other reason is run again by hand: `gh workflow run release.yml -f tag=v<version>`.
