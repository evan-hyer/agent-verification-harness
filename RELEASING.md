# Releasing the npm skill

The npm package contains the standalone skill, the Spec Kit preset and the offline verifier. They ship together. Change [SKILL.md](skills/agent-verification-harness/SKILL.md) when the agent's behavior changes. A version bump alone needs no skill edit.

## Normal release

1. Merge changes into `main` using [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). Use `fix:` for a patch and `feat:` for a minor release. Flag incompatible changes with `!` or a `BREAKING CHANGE:` footer. Before 1.0, breaking changes bump the minor version. Maintenance commits such as `chore:` alone generally produce no release.
2. [Release Please](https://github.com/googleapis/release-please-action) opens or refreshes a release PR. Review the changelog, package and lockfile versions, release manifest and preset version. Keep the inline version marker in [preset.yml](speckit/preset.yml). The manifest tracks the last GitHub release, so it can temporarily lag a version already prepared in source.
3. Check the [workflow runs](https://github.com/evan-hyer/agent-verification-harness/actions/workflows/release-please.yml) on main. The workflow explicitly tests the bot's PR head, including packed installs against both supported Spec Kit versions and script types. Review any changes to agent instructions and upgrade behavior before merging.
4. Merge the release PR after all five required checks pass and review conversations are resolved. The workflow creates the GitHub tag and release, checks that revision again and attaches the preset ZIP. These GitHub artifacts can appear before npm publication.
5. **Approve npm publication separately.** Open the release workflow run and select **Review deployments**. Confirm the tag, commit and checks, then approve the `npm` environment. Only `@evan-hyer` can approve it, including when the owner initiated the run. The job then publishes with provenance.
6. Check the [registry](https://www.npmjs.com/package/@evan-hyer/agent-verification-harness) for the new version and provenance, then smoke-test the exact published version in a disposable project.

## Trust and recovery

The `main` branch requires a PR, the offline job, four Spec Kit compatibility checks and resolved conversations. Force pushes and deletion are blocked. [CODEOWNERS](.github/CODEOWNERS) requests owner review across the repository. A solo maintainer can merge their own passing PR without another reviewer's approval. Keep the `npm` environment restricted to `main` with owner review required and administrator bypass disabled.

The release also attaches a standalone MIT-licensed ZIP for [Spec Kit community discovery](https://github.github.com/spec-kit/presets/publishing.html). Before [submitting a preset](https://github.com/github/spec-kit/issues/new?template=preset_submission.yml), test the exact GitHub release URL from the [preset README](speckit/README.md) in a fresh project. Check the delivered commands, composition with another preset and removal. Catalog submission and updates are manual.

- The [workflow](.github/workflows/release-please.yml) uses the built-in GitHub token for release PRs and tags. The repository allows GitHub Actions to create and approve pull requests. The workflow never approves a PR.
- Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for `@evan-hyer/agent-verification-harness` with owner `evan-hyer`, repository `agent-verification-harness`, workflow filename `release-please.yml`, environment `npm` and publish permission. Restrict that GitHub environment to the `main` branch. Only the publish job requests an OIDC token. No npm token secret is required.
- Use **Run workflow** on main to reconcile pending commits or a merged release PR. This does not force a version or republish an existing tag.
- If publication fails, first check the exact version on npm. If absent, fix the external problem and use **Re-run failed jobs** on the original release run to retain its release outputs. Re-running the entire workflow can find an existing tag and skip publication. Never move a published tag or reuse a published npm version. Ship a correction in a new PR.
