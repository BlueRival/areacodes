# Release

Every merged pull request is a release. CONTRIBUTING.md, "Releases", has the full path, and the comment
at the top of each workflow in `.github/workflows` says what that workflow does. The steps
are in the shared workflow, https://github.com/BlueRival/.github-oss; a fault in them is an issue there.

1. The pull request description has exactly one line `change_scope: revision`, `minor` or
   `major`. Never set the version in `package.json`: the release bot does.
2. Read the result of every check. Then approve your own finished work, or internal work, with the
   label `release`; no one else has to be asked. An approving review does the same on a pull request
   that another account opened. CONTRIBUTING.md, "Who may approve", has the roles.
   - A pull request from the public waits for an owner. An agent reviews it and comments, and never
     approves, labels or merges it.
   - On a pull request from Dependabot, first check that only versions change, and that each pinned
     commit is the one of the release it names.
   - A safe weekly data update enters the queue without this step.
   - Nothing merges past a test that failed, was skipped or did not run. Only an owner approves an
     exception, for that one case, in writing on the pull request.

   The queue merges the pull request once every required check passes. A draft waits until it is
   marked ready. When the label did not start the queue, start it by hand:
   `gh workflow run release.yml -f pull_request=<number>`.

3. The merge tags the commit, and the tag publishes to npm with provenance and creates the
   GitHub release. Check it with
   `gh attestation verify areacodes-<version>.tgz --repo BlueRival/areacodes --signer-repo BlueRival/.github-oss`.
4. A job that no runner took is run again by itself. A release that failed for any other reason
   opens an issue, and is run again by hand: `gh workflow run release.yml -f tag=v<version>`.
5. An issue "Read the late result of ...": the queue merged without a check of another company whose
   service was down. Once the service works, read its result, fix what it finds in a new pull
   request, and close the issue.
