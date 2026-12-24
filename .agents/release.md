# Release

Every merged pull request is a release. CONTRIBUTING.md, "Releases", has the full path, and the comment
at the top of each workflow in `.github/workflows` says what that workflow does. The steps
are in the shared workflow, https://github.com/BlueRival/.github-oss; a fault in them is an issue there.

1. The pull request description has exactly one line `change_scope: revision`, `minor` or
   `major`. Never set the version in `package.json`: the release bot does.
2. An admin approves the head commit: an approving review, the label `release` on the admin's own
   pull request, or `gh workflow run release.yml -f pull_request=<number>`. The queue then merges
   it once every required check passes. A draft waits until it is marked ready. A safe weekly data
   update enters the queue without this step.
3. The merge tags the commit, and the tag publishes to npm with provenance and creates the
   GitHub release. Check it with
   `gh attestation verify areacodes-<version>.tgz --repo BlueRival/areacodes --signer-repo BlueRival/.github-oss`.
4. A job that no runner took is run again by itself. A release that failed for any other reason
   opens an issue, and is run again by hand: `gh workflow run release.yml -f tag=v<version>`.
5. An issue "Read the late result of ...": the queue merged without a check of another company whose
   service was down. Once the service works, read its result, fix what it finds in a new pull
   request, and close the issue.
