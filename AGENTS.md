# areacodes

The home page of this package is https://bluerival.com/oss/areacodes. package.json `homepage` points to it.

- Node.js 26 for development (`.nvmrc`). The package supports every Node.js line the Node.js project still
  maintains; `engines` names the oldest one.
- `npm run lint`, `npm run typecheck` and `npm test` must pass before a commit. The pre-commit hook runs them.
- The published library has no runtime dependencies.
- Tests never reach the network.
- Commit messages start with the number of the GitHub issue they serve, for example `#9 ...`.
