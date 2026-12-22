---
title: Documentation Workflow
parent: Development
nav_order: 5
layout: page
---

# Documentation Workflow

This page explains how BUG documentation is built and published, with a focus on how module docs are derived from module files and GitHub Actions.

---

## Sources of Truth

For each module in `src/modules/<module-name>`, documentation is assembled from three files:

- `README.md`: main documentation body for the module page.
- `CHANGELOG.md`: version history appended to the module page.
- `module.json`: metadata used in the generated modules index (name, description, version, status).

The docs generator reads these files and creates static pages in `docs/pages/modules`.

---

## Module Docs Generation

The generator script is `docs/scripts/generateModules.js`.

It performs the following steps:

1. Enumerates all folders in `src/modules`.
1. Reads each module's `module.json` for title, description, version, and status.
1. If `README.md` exists:
    - Creates `docs/pages/modules/<module>/index.md`.
    - Prepends Jekyll front matter.
    - Injects the README body.
    - Appends `CHANGELOG.md` content (if present).
1. Copies `src/modules/<module>/assets` to `docs/pages/modules/<module>/assets`.
1. Rebuilds `docs/pages/modules/index.md` as a generated modules table.
1. Rewrites `docs/_data/sidebar.yml` for the docs navigation structure.

Important behavior details:

- README placeholders of `{DOCS_BASEURL}` are replaced during generation.
- Modules without `README.md` still appear in the modules table, but without a link.
- `docs/pages/modules/index.md` is generated output and should not be treated as hand-authored content.

---

## Root README Module List

The supported modules table and module count in the root `README.md` are generated from module metadata. The table shows each module's status, including `development` and `beta`; archived modules are excluded.

When adding, removing, or changing module metadata, run the following command and include any README changes in the same pull request:

```bash
node scripts/generate-modules-readme.mjs
```

CI checks that the generated content is current. To run the same check without modifying the README, use `node scripts/generate-modules-readme.mjs --check`.

---

## GitHub Actions Involved

### Documentation and Site Publishing

Workflow file: `.github/workflows/documentation.yml`

Trigger:

- Push to `main` for docs, storybook, core client component/story paths, and `src/modules/**/*.md`.

Jobs:

1. `codespell`: checks spelling in `docs`.
1. `pages`:
    - builds Storybook from `src/client`,
    - copies it to `docs/storybook`,
    - runs `node docs/scripts/generateModules.js`,
    - builds the Jekyll site,
    - uploads the Pages artifact.
1. `deploy`: deploys the Pages artifact to GitHub Pages.

This means module docs are regenerated at publish time, not manually curated in `docs/pages/modules`.

### Version and Changelog Automation

The stable release workflow (`.github/workflows/release.yml`) is disabled unless the repository variable `RELEASE_AUTOMATION` is set to `enabled`. Nightly image publishing is separate and is skipped unless push CI succeeded for the latest `main` commit.

When enabled, the workflow:

1. Reconciles the latest `main` commit only after its push CI succeeds.
1. Publishes any pending release commit after checking that exact commit passed push CI and its generated metadata is valid.
1. Prepares a version pull request for remaining runtime changes. Affected modules are bumped once per batch, with commit links in their changelogs. Commit-message prefixes are not required.
1. Publishes the merged version commit after its own push CI succeeds. The image's revision label, Git tag, and recorded image digest identify that commit.

The workflow posts a Slack message when a release starts and updates it with the result. Notification failures do not fail the release.

CI regenerates release metadata from the version pull request's exact base and rejects stale or altered output. The generated PR is eligible for trusted-PR auto-merge and must pass the required checks and merge queue.

The trusted-PR workflow enables auto-merge for non-draft, same-repository PRs by organization members, owners and repository collaborators, and for Dependabot minor or patch updates. Fork PRs and other authors are not auto-merged. Mark work as draft to prevent automatic merging. The workflow checks that the target branch still requires the `required` check on up-to-date branches and a single-PR, all-green merge queue; it never bypasses those rules.

`RELEASE_PR_TOKEN` is also needed as a Dependabot secret for Dependabot-triggered runs. Store the token through GitHub settings, not in source or chat. Auto-merge will fail explicitly if the token is unavailable.

Release selection excludes Markdown, test files, and test-only directories. Shared manifests and module assets are treated as runtime inputs, so a test-only edit to a shared manifest can still trigger a release.

Before enabling the workflow:

- Configure `main` to require the `required` check on up-to-date branches. The workflow refuses to run without this rule.
- Add `RELEASE_PR_TOKEN` as a repository secret. Use a token with contents and pull-request write access so generated pull requests trigger CI. The release workflow also uses it to push release tags, because `GITHUB_TOKEN` cannot push tags whose history changes workflow files. Do not put the token in source or chat.
- Ensure no other publisher writes stable version tags or `latest`. GHCR tags are mutable, and the workflow's conflict checks cannot prevent a simultaneous independent writer from changing a tag between a check and a write.
- Verify that failing checks block merges. An account with ruleset bypass privileges can bypass these safeguards; do not use bypass to merge a release.

Then set `RELEASE_AUTOMATION` to `enabled` and run the Release workflow on `main`. Manual runs still require successful push CI for the exact commits they process.

Publication keeps a `sha-<commit>` staging tag for recovery. It refuses conflicting version tags, records the image digest in an annotated Git tag, and does not move `latest` backwards. After writing an image tag, it briefly retries verification to allow for registry propagation, but still requires an exact digest match. If a release fails partway through, rerun the Release workflow; do not delete the staging image or rewrite the Git tag.

For the first batch only, the existing incorrect `v3.1.93` Git tag is bypassed in favour of the commit recorded in the published `3.1.93` image. The batch includes the pending Cisco SG and Pinger changes. Do not merge the old generated Cisco SG pull request separately.

---

## Practical Flow for Module Authors

When documenting or changing a module, the typical flow is:

1. Update `src/modules/<module>/README.md` and module assets.
1. Commit module code/docs changes with descriptive commit messages.
1. Merge to `main`.
1. Documentation workflow regenerates module pages and deploys GitHub Pages.

For local verification before pushing:

```bash
npm ci
node docs/scripts/generateModules.js
```

Then inspect `docs/pages/modules/index.md` and generated module pages.

---

## Maintenance Notes

- Treat module `README.md` as the primary authored documentation.
- Avoid hand-editing generated module output unless debugging the generator itself.
