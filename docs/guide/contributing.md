# Contributing

sld-ts is an npm workspaces monorepo: every package is in `packages/*`, and this site is in
`docs/`. The conventions are in
[AGENTS.md](https://github.com/jjwtay/sld-ts/blob/main/AGENTS.md). In short: tests come first,
types are strict, `oxlint` has no warnings, and `oxfmt` formats.

## Commands

You need Node.js 24.

```sh
npm install
npm test            # behavior and types
npm run check       # generated code, formatting, lint, types, tests, build and this site
npm run check:live  # reads styles of public servers, and compares colors with their map images
npm run docs:dev    # this site, on your computer
```

## Generated code

`npm run generate` writes everything in `packages/*/src/generated/` from the schemas, and it is
committed. Do not edit it. What servers add to the standard is in `scripts/generate/`. The copies
in `schemas/` stay as published.

## Test files

Styles of others are not added, since most say nothing about their license. Write a small one that
shows the case.

## Releases

[Changesets](https://github.com/changesets/changesets) manages the versions. Describe a change that
users will notice with `npm run changeset`, and commit the file that it makes.
