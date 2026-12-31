# Plan for 0.2.0

## Desired outcome

A developer describes a rule once, reviews the consequential examples in the normal specification conversation, and sees what happened to those same examples during implementation. Keep the existing install entry point and Spec Kit commands. Preserve the standalone skill for projects using another workflow.

## Implementation sequence

1. **Check the two supported Codex versions.** Inspect the generated skills from Spec Kit 1.1.3 and 1.5.1. Use the common preset composition strategy. Keep standard frontmatter, scripts, checklist handling and handoffs. Verify the actual materialized skills using fresh projects. A valid manifest alone is insufficient.
2. **Write one short instruction per existing stage.** Specify identifies the affected story, points to canonical cases or drafts compact examples, and explicitly requests applicable tests. Clarify edits only unsettled outcomes. Plan selects an independent observation, a counterexample and a fitting environment. Tasks carries the source path and case names forward. Analyze checks for holes without writing. Implement reads the source cases, runs checks and distinguishes faults from missing evidence. Converge only appends genuinely new remediation work. No stage requires an extra invocation or separate report.
3. **Ship one additive preset with the npm package.** Keep rule values in their existing authoritative examples. Use data for independent decisions and scenarios for sequences. Preserve project-native tests for infrastructure, timing, bulk behavior and UI interaction. Ordinary copy edits should incur no new ceremony.
4. **Integrate with the existing installer.** Detect the default project-local Codex target. Validate the selected version, project shape, generated skills, existing customizations and preset state before writing. Use the official matching CLI in isolation. Verify the rendered output before changing the project. Preserve a standalone install and report why integration was skipped when compatibility cannot be established. Leave Claude and global installs alone. Support the unmodified 0.1.0 skill, refuse changed files and make a second run safe.
5. **Exercise installation and upgrade.** Test standalone, unsupported versions, missing tooling, unsupported layouts, edited or linked files, malformed input, repeat installs, packaging and error handling. In disposable projects exercise both real CLIs, inspect every target skill and confirm the official registry and removal path. Verify the active feature, user files and unrelated commands are untouched.
6. **Explain the workflow and its limits.** Walk through two transitions that end in the same state but require different outcomes. Show exactly what the developer reviews, what the agent runs and which claims remain unverified. Align onboarding, design notes, package and lockfile versions. Leave publication to the release owner.

## Acceptance and evaluation

- The existing install works from a packed archive. Supported projects receive guidance in exactly the intended commands. Reinstalling a matching copy leaves files unchanged. A user's edits survive an incompatible or failed install.
- A behavior change yields one reviewable source of expected outcomes with stable names. The plan and tasks refer to that source and require evidence for each affected outcome. A skipped optional analysis step cannot remove the implementation check.
- In a manual review, change a proposed implementation from “previously open” to “previously not won.” The direct lost-to-won case must distinguish them. A correct implementation must pass the same cases. A runner failure or unavailable org must remain visible. A prompt or generated file cannot demonstrate product behavior.
- Separately evaluate agent behavior by replaying matched tasks with and without the preset at a fixed model and budget. Use independent hidden cases, a changed expectation, an unavailable environment and a documentation-only control. Compare false completion, escaped faults, unnecessary questions and time. Do not infer effectiveness from installation tests.

## Scope and rollback

No new Spec Kit commands, custom workflow, hooks, background process, cloud access, automatic release permission or change to the decision engine. Use the native preset removal path described in [SPECKIT.md](SPECKIT.md). Independently protect important requirements, test runners and CI decisions before using results to block or authorize a release.
