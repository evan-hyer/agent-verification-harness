# Agent Verification Harness preset

Carry named acceptance examples from requirements into implementation with the seven existing Spec Kit stages. The preset adds instructions to specify, clarify, plan, tasks, analyze, implement and converge. It adds no commands. No extensions are required.

## Install the preset

Use a clean Spec Kit project and review any existing presets first. The command below becomes available when the corresponding GitHub release is published. Use this route for the preset alone. If the npm installer already applied the preset, skip this step.

<!-- x-release-please-start-version -->
```sh
specify preset add --from https://github.com/evan-hyer/agent-verification-harness/releases/download/v0.3.0/agent-verification-harness.zip
```
<!-- x-release-please-end -->

The manifest allows Spec Kit 1.1.3 through 1.5.1. Automated compatibility tests cover Codex with 1.1.3 and 1.5.1, using Bash and PowerShell. Other versions and agent integrations are unverified.

## Try it

Start a fresh session and use your ordinary specification command. For example, ask `$speckit-specify` to create a kickoff task when an open sale becomes won. Review two cases with different starting states. An open sale should create a task. A previously lost sale changing directly to won should create none under this policy.

Check the plan and tasks for both case names, the original source of expectations and a way to count the saved tasks. Implementation should report actual results and missing evidence. The preset supplies guidance. It does not supply a test runner, authorize external actions or enforce release decisions.

Use `specify preset list` to inspect installation. Back up edits before removing with `specify preset remove agent-verification-harness`. See the [full walkthrough](https://github.com/evan-hyer/agent-verification-harness/blob/main/SPECKIT.md) for compatibility and removal details.

[MIT License](https://github.com/evan-hyer/agent-verification-harness/blob/main/LICENSE)
