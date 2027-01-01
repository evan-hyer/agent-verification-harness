# Acceptance examples inside Spec Kit

Version 0.2.0 adds guidance to seven existing Codex skills. Continue using the normal sequence for your project, including any optional steps you already use. The preset introduces no new commands, hooks, approval form or required report.

## What the developer sees

> **Developer** — $speckit-specify When a seller wins an open Opportunity, schedule customer kickoff for tomorrow.
>
> **Agent** — I have one clear case. An open deal becomes won and gets one Task. If a seller corrects a lost deal directly to won, should it also get a Task?
>
> **Developer** — No. Only a transition from open qualifies.

The story can now include two independent examples. Each starts without a kickoff Task.

| Case | Before | After | Expected new kickoff Tasks |
| --- | --- | --- | ---: |
| Open sale won | Open | Won | 1 |
| Lost sale corrected | Lost | Won | 0 |

The story explicitly requests automated acceptance tests for both names. The normal review also settles who owns the Task and which time zone defines tomorrow. If the project already has a table that answers these questions, reference its path and row names. Keep expected values there. For an existing external table that needs a change, show the proposed difference during specification and apply it only within approved implementation work.

A plan can now distinguish two implementations that look identical in the UI. Both save Closed Won. Checking only that the previous stage was *not won* would schedule an unwanted Task on the correction. Query the committed Tasks for each test Opportunity. Changing the condition to this faulty alternative in an isolated test should fail **Lost sale corrected** for a count of one, leaving **Open sale won** green.

The examples above illustrate the workflow. They are not additional live results. In the [Salesforce lab](salesforce/LAB.md) a native Apex test covers a lost-to-won correction within a group. The external REST route currently exercises open-to-lost. It would need a new fixture and explicit expected count to verify a direct correction. Reopening and winning again belongs in a sequence that checks the original Task ID. A table of independent final stages cannot show that identity survived.

## What travels between stages

| Existing step | What changes in its normal output |
| --- | --- |
| `$speckit-specify` | Put named examples or references in the story. State which cases require automated tests. Show changed expectations and material unknowns for review. |
| `$speckit-clarify` | Resolve an uncertain outcome with the smallest useful example. Preserve settled decisions and update only the affected part of the spec. |
| `$speckit-plan` | Link source and case to the actual entry point, independently observed result, runner, environment and a fault the check would catch. |
| `$speckit-tasks` | Put the source path and case names in story tasks. Include a regression or baseline, the change, rerun and cleanup. Keep manual or unavailable checks visible. |
| `$speckit-analyze` | Report missing, conflicting or weakened coverage in the existing read-only analysis. |
| `$speckit-implement` | Open the source cases even when analysis was skipped. Run authorized project tests. Report observed failures, flaky results, missing environments and cleanup in the completion summary. |
| `$speckit-converge` | Use the existing append-only rules for distinct unresolved gaps. Leave a converged task file unchanged. |

The explicit test request matters. Both supported task generators treat tests as optional unless the specification requests them or the developer asks for TDD. Both implementation skills read plan and tasks as required inputs, so a case mentioned only in the specification can be missed.

For a new executable table, its test reader must validate the shape and run each named row. Test code should consume the approved values directly. A Markdown table alone is a proposal until the reader actually runs. Reuse existing project suites for real browser interactions, transaction limits, persistence and device checks. A documentation edit should not need a new test matrix.

## Installation and removal

Use the [existing install command](README.md#install-the-skill) at the project root. The standalone skill works without Python or Spec Kit. Preset integration needs a trusted matching `specify` executable on PATH. The installer excludes npm dependency directories from the CLI search. Open a new Codex session after installation.

| Project state | Result |
| --- | --- |
| Spec Kit 1.1.3 or 1.5.1, Codex only, stock PowerShell or Bash command skills | The matching CLI generates and registers the preset in an isolated project. The installer applies the checked output to the target. |
| Same preset and generated files | Reinstall verifies them and leaves the existing files intact. |
| Missing or mismatched CLI, different version, another preset, extension, local command override, linked destination or modified Spec Kit skill | The installer reports why it skipped integration and keeps the standalone skill. Review local changes before retrying. |
| No Spec Kit project, global install or Claude install | Standalone skill only. |
| Unmodified 0.1.0 standalone skill | The installer upgrades its instructions in place, preserving other files. A conflicting edit to the standalone skill blocks installation. |

Inspect the install message for **Spec Kit preset installed**, **already installed** or **skipped**. A successful standalone install can coexist with skipped integration. To remove the integration, review or back up local edits first. Use Spec Kit's existing `specify preset remove agent-verification-harness` from the project root. Removal may normalize core skill headings and YAML and retain an empty registry. Reinstallation recognizes the matching CLI's removal output. Disabling a preset alone can leave its delivered skills in place. Remove the standalone skill separately by deleting only its reviewed directory.

## How the installer protects local work

The [manifest](speckit/preset.yml) uses the [preset composition API](https://github.github.com/spec-kit/presets/api.html) to prepend short instructions to existing commands. No command is replaced wholesale. [Codex delivery](https://github.github.com/spec-kit/integrations/codex.html) materializes the resulting commands in `.agents/skills/`. Changes to an output template alone would not update their behavior.

The [installer](bin/speckit.mjs) checks matching project and CLI versions, builds a clean Codex baseline, and uses the official CLI to add the local preset in a temporary directory. It checks for the original instruction body and one stage marker per command, then compares all target skills before changing any. Only the seven generated skill files and `.specify/presets/` registry and preset files are applied. Normal write failures trigger rollback. A process interruption during file updates can still require restoring changes from version control. Existing feature selection, project scripts, constitution, templates and product files are outside the write set.

The [compatibility test](.github/scripts/compat.mjs) exercises packed installations with real CLIs. The [implementation plan](PLAN.md) separates these checks from evaluating whether an agent actually discovers defects.

## Limits

The preset supplies instructions. It does not enforce human review, freeze expectations, run the project's tests at install time or guarantee the agent followed the instructions. A requirement omitted from both examples and checks can escape. Keep consequential expectations and the runner under independent review. Trusted CI must verify the final candidate and required environments separately.

The repository's optional `preflight.mjs` checks document presence for an explicit feature directory. It does not verify behavior or choose a feature for the user. The local [decision engine](ENGINE.md) remains available for projects that already collect structured evidence.

### Structured examples in the existing stages

When a feature already uses a [structured contract](ENGINE.md#reviewed-examples), specify and clarify surface unresolved decisions. Plan and analyze use the installed skill's read-only planner when the contract and candidate are available. Tasks carry case IDs forward. Implement compares final observations with the contract. Converge reports remaining gaps. Without a trusted baseline, approval is unchecked. The preset alone has no executable engine. These are agent instructions, so a required CI check should independently run the same comparison for consequential changes.
