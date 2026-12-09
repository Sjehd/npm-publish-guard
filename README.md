# npm-publish-guard

A dependency-free Node.js CLI that inspects the **actual npm package archive** before you publish. It checks release metadata and the file list returned by `npm pack --dry-run`, looking for common accidental secret and development-file inclusions.

## Requirements

- Node.js 20 or newer
- npm available on PATH

## Run without installing

From the package directory:

```sh
npx --yes npm-publish-guard
```

Or clone this repository and run:

```sh
node bin/cli.js /path/to/package
node bin/cli.js /path/to/package --json
```

The command uses `npm pack --dry-run --json --ignore-scripts`; it does not publish, create a tarball, or execute package lifecycle scripts.

## Checks

- package name and complete MAJOR.MINOR.PATCH version
- description, license, repository metadata and a files allowlist
- `private: true`, which blocks npm publication
- README and LICENSE presence in the packed file list
- common sensitive paths such as `.env`, `.npmrc`, private keys, credentials, `.git` and `node_modules`
- whether the declared `main` entry point is included in the archive

Errors produce exit code 1; invalid CLI usage produces exit code 2. Warnings do not fail the command. JSON output is intended for CI integrations.

## Limitations

This is a heuristic release check, not a complete secret scanner or security guarantee. It does not inspect file contents, resolve every `exports` condition, validate registry permissions, or guarantee that a package is safe. Review the archive and run your normal release checks before publishing.

## Development

```sh
npm test
npm run check
```

MIT licensed.
