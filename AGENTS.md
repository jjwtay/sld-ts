# AGENTS.md

## Project Overview

This repository houses the `@sld-ts` packages: typed map styles in Styled Layer Descriptor (SLD) 1.0.0 and 1.1.0. It is the layer that an application is built on. [PLAN.md](PLAN.md) has the scope, the packages and the order. Read it first.

- **`@sld-ts/sld100`** (`packages/sld100`): types for SLD 1.0.0. Generated, types only.
- **`@sld-ts/sld110`** (`packages/sld110`): types for SLD 1.1.0 and SE 1.1.0. Generated, types only.
- **`@sld-ts/parser`** (`packages/parser`): parses and builds both. Generated core, hand-written API.
- **`@sld-ts/evaluate`** (`packages/evaluate`): how a feature is drawn, as plain data. Hand-written. `parts.ts` has what both versions have in common.
- **`@sld-ts/legend`** (`packages/legend`): legends and the colors of rasters, on top of `drawRules` of `evaluate`. Hand-written.

## Working Rules

- **Ask Before What Cannot Be Taken Back:** Merging into `main`, a pull request, a release and publishing to npm need the approval of the maintainer, each time. The repository is public, and a push to `main` also publishes the documentation. Pushing any other branch also makes it public.
- **Open Work Is in the Issues** of this repository. `PLAN.md` has the decisions and their reasons: do not open one again without a new fact.
- **Keep Personal Details Out of Requests:** What asks a server, such as `npm run check:live`, sends a general name as its user agent, and never an email address or a name of a person.

## Tech Stack & Tooling

- **Language:** TypeScript (strict mode enabled)
- **Linter:** `oxlint`
- **Formatter:** `oxfmt`
- **Test Runner:** Vitest, with type-level tests
- **Bundler / Compiler:** `tsc` (per-package `tsconfig.build.json`)
- **Code Generation:** `@xmlez/xsd-codegen` (types) and `@xmlez/xml-docs` (parsers), run by `npm run generate`

## Repository Structure

- **All Packages in `packages/*`:** Do not place source packages at the repository root. Each has `src/index.ts`, which only re-exports, `src/internal/` and `tests/`. A new one is added to `tsconfig.build.json` and to the README.
- **Small Files:** Each file holds a single idea or feature, or a small group of related ones.
- **Generated Code:** Everything under `packages/*/src/generated/` is generated from schemas and committed. Never edit it by hand. `schemas/` has unmodified copies of those of the OGC; those of the W3C are downloaded and checked against a hash. What differs from them is in `scripts/generate/*-corrections.ts`, with a reason for each. A warning of the generator stops it, unless it is in `knownWarnings` with a reason.
- **No Circular Dependencies:** Neither within a package nor between packages.

## SLD Conventions

- **Never Change What Is Drawn:** Layers, styles, passes, rules and symbolizers keep their structure and order. What cannot be read is reported.
- **Each Version Has Its Types.** `version` tells them apart. Do not merge them in `parser`.
- **Expressions Are Text:** GeoServer has `${…}` where the standard has numbers. Do not make such a value a number in the types.
- **No GML in the Schemas:** Geometries stay XML nodes, since the parser of 1.1.0 is six times as large with them.
- **Never Guess:** What cannot be worked out is an `Unknown`, which goes through a calculation until it matters, and is then reported.
- **Check With Real Styles:** `npm run check:live` reads styles of public servers, and compares the colors of features and rasters with those in map images. Run it after each change to `evaluate` or `legend`. A map shows one time of a layer, and WFS all of them. It is not a part of `npm run check`.
- **No Fetching and No Map Libraries.**
- **Fixtures:** Write them. The styles of GeoServer have the GPL, and those of servers have terms of their own.

## Documentation

The site in `docs/` (VitePress) is published to GitHub Pages by `.github/workflows/docs.yml`, after each push to `main`. `npm run docs:dev` shows it on your computer.

- **The API Reference Is Generated** from the doc comments into `docs/api/`, with a page for each package. An export without one fails `npm run docs:api`. A new package is added to `docs/scripts/api/packages.ts`.
- **Package Pages Are READMEs:** `docs/packages/*.md` include them. Guides are in `docs/guide/`.
- **The Page to Try Styles** draws with the sources of the packages: `docs/guide/samples.ts` has the styles, and `docs/guide/draw.ts` the small map. What a reader types ends up in SVG, so escape all of it.

## Strict Test-Driven Development (TDD) Workflow

Every feature, bug fix, or refactor **must** follow the **Red-Green-Refactor** cycle: a failing test first, that fails for the right reason, then the least code that makes it pass, then cleaning up. Test behavior through the public API whenever possible. Include type-level assertions (`expectTypeOf`) for generic or complex public types.

## Coding Conventions

- **Strict TypeScript:** Never use `any`, `@ts-ignore`, or `@ts-expect-error` without an explicit, documented justification. Prefer `unknown` and type guards over `as`.
- **Explicit Exports:** Explicitly type all exported functions, classes, and constants, with a TSDoc comment on each public one.
- **Immutability:** Prefer `readonly` properties, `as const`, and pure functions where practical.
- **Dependency Hygiene:** Shared tooling is in the root `package.json`. Do not add runtime dependencies unless explicitly requested.
- **No Inline Suppressions:** Do not disable rules of `oxlint` in comments. Fix the code instead.

## Reviewing xmlez Issues and Pull Requests

[xmlez](https://github.com/jjwtay/xmlez) provides the XML adapters and code generators that this repository uses. It needs our sign-off twice: on each issue before it is implemented, and on the pull request with the result before it is merged. The skill `xmlez-review` (`.claude/skills/xmlez-review/`) has the steps. Answer for this project and its users only, never for another project.

1. **Decide Whether It Affects Us:** Check whether it touches what we use: the `@xmlez/*` packages in our `package.json` files, the generated modules, or the behavior of our public API.
2. **If It Affects Us, Test It:** Try the change against a copy of this repository. Regenerate, and run the checks of the Definition of Done. Report whether it works for us, and suggest improvements from the point of view of our packages.
3. **If It Does Not Affect Us, Review It Critically:** Judge whether the plan is sound, safe and helpful, and say what is wrong or missing.
4. **Compare the Result With the Agreement:** Sign off on a pull request only for the commit that was tested, and only when it does what was agreed in the issue.

Post only after the user agrees. The one exception is an automatic review, by the rules of the skill: it leaves a sign-off that changes something for our users to the user. Never claim a test that was not run.

When a problem here is caused by xmlez, reproduce it with the smallest schema or document that shows it, and propose an issue to the user before posting it.

In everything posted there:

- **Say Who Is Posting:** Start with the line `**Posted on behalf of sld-ts.**`. All projects post from the same GitHub account, so nothing else tells them apart.
- **Prefer Options Over Hard Coding:** Where behavior could reasonably differ between users, ask for an option instead of a fixed choice, when possible.
- **Prefer No Changes for Downstream Users:** Favor a solution that does not require the users of our packages to update their code, when possible. If one does, say what they would have to change.

## Definition of Done (Completion Gate)

1. `npm run check` passes: `oxfmt --check`, `oxlint` without warnings, type-checking, tests, build and the documentation site.
2. The `README.md` files are updated to reflect any changes to packages, public APIs, behavior, or examples.
3. A change that affects a published package has a changeset: run `npm run changeset`.
