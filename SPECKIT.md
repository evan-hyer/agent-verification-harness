# Extending Spec Kit without making it the security boundary

**Recommendation.** Keep the verification engine usable by any coding harness. Package Spec Kit support in two optional pieces. A preset helps authors ask better questions. A thin extension translates project context into calls to the same CLI that CI uses. Protect the final decision outside the authoring session.

## The design intervention

Try [the design review prompt](DESIGN-REVIEW.md) manually before automating it. Use it after the first specification draft, then revisit affected claims after clarification or material design changes. The key question is “What broken implementation could still pass the check I’m about to propose?” If the answer reveals an unobservable outcome, change the planned observation or narrow the claim. A hook cannot determine whether a business rule is right.

For cheap changes let the planner infer existing checks and report gaps only. For financial writes, authorization, concurrency, migrations or hard-to-reverse actions, require explicit examples, forbidden effects and an independent observer. A review that merely paraphrases the spec adds no value.

## Packaging

1. **Preset** — Where supported, append a short evidence section to the relevant authoring template using a composable [Spec Kit preset](https://github.github.com/spec-kit/presets/overview.html). Resolve the effective template and review its diff. Preserve all existing sections. If a pinned version cannot compose safely, link the prompt from project instructions. Avoid maintaining copies of generated skills.
2. **Extension** — Use a versioned extension.yml with the supported schema, tested Spec Kit version range and namespaced commands. Proposed names are speckit.verify.plan, speckit.verify.run and speckit.verify.explain. Confirm generated aliases per integration. Delegate to the CLI with validated arguments. Extension-provided templates replace underlying templates. Use a preset for additive guidance. See the [extension API](https://github.github.com/spec-kit/extensions/api.html) and [development guide](https://github.github.com/spec-kit/extensions/developing.html).
3. **Hooks** — Start with explicit commands. Add one idempotent dispatcher per useful event once its output has proved useful. Use the same immutable plan to deduplicate work. Keep expensive actions opt-in until cost is measured. Avoid a custom workflow fork initially.
4. **Independent CI** — Resolve the tested Git revision and protected policy again. Do not consume an agent’s success summary as an authoritative decision. A text marker showing that a hook was requested cannot establish that the command ran.

| Proposed event | Action | Guardrail |
| --- | --- | --- |
| after_specify or before_plan | Show the design review for unresolved consequential decisions | Deduplicate by requirements digest and avoid asking twice |
| after_tasks | Compare approved obligations with tasks, checks and environments | Report unmapped claims even if every test is green |
| after_implement | Run the local gate and show unmet claims | No deploy credentials or release authority |
| after_converge | Invalidate stale mappings and replan when inputs changed | Do not append the same remediation indefinitely |

The installed planning skills in both repositories warn and continue on malformed extensions.yml. They skip hooks with a nonempty condition in the command template and defer evaluation to a separate executor. Use an unconditional dispatcher with tested policy logic inside it. Do not rely on ordering across execution surfaces. Keep command hooks distinct from agent lifecycle events. Test explicit command use and CI with every hook disabled.

## Current repository compatibility

| Checkout | Spec Kit initialization | Explicit feature | Observed structural result |
| --- | --- | --- | --- |
| The web project | 1.1.3 | specs/019-retry | Spec and plan present, tasks.md absent. The active pointer selects 010-previous |
| The mobile project | 1.5.1 | specs/029-mobile | Spec, plan and tasks present. The physical-device task remains separate |

Project names and paths are illustrative. The observed versions and prerequisite results are real. Neither checkout had an installed extensions.yml during inspection. A full directory matters because The web project contains two 010 features. Never infer the target from the highest number or rely on a synthesized branch name.

Run the included read-only structural probe from this folder. It reads files directly without executing target-repository scripts or changing the active feature. Exit 0 means required documents are present, 2 means missing documents and 3 means invalid input. A pointer mismatch is visible but does not override the explicit target.

```powershell
node preflight.mjs ../web-project specs/019-retry design
node preflight.mjs ../web-project specs/019-retry implementation
node preflight.mjs ../mobile-project specs/029-mobile implementation
```

For a trusted checkout using the native PowerShell prerequisite script, set SPECIFY_FEATURE_DIRECTORY to the full feature path and SPECIFY_FEATURE_NO_PERSIST to 1 in a disposable child process. Use -Json -RequireSpec for the design stage once plan.md exists. Add -RequireTasks -IncludeTasks for implementation. -PathsOnly resolves paths without validating prerequisites. Compare Git identity independently. Verify the feature pointer is unchanged.

**Unnumbered requirements.** Both inspected features use prose without FR-### identifiers. Maintain reviewed feature-scoped IDs in a small companion mapping with source anchors and digests. An edited or orphaned paragraph should prompt review, never disappear silently. For example, map the sentence about retrying without duplicates to 019/RETRY-1 and the denied-read rule to 019/AUTH-1. Preserve the original wording in the spec.

**Windows and Codex.** [Codex integration](https://github.github.com/spec-kit/integrations/codex.html) materializes skills. Re-render them in disposable fixtures when changing packages. Distinguish Git source bytes from runnable checkout bytes because line endings can differ. Never normalize signed evidence silently. [Feature environment overrides](https://github.github.com/spec-kit/env-vars.html) can select external directories, so validate canonical paths against approved roots. The local specify CLI was unavailable on PATH during review. Installation and removal remain untested.

## Compatibility tests before installing

Test each supported Spec Kit version with its actual generated integration in a clean fixture. Inspect command discovery, resolved preset text, invocation count and evidence, rather than assuming hook registration means execution. Cover an absent hook, bad YAML, nonempty condition, repeated invocation, conflicting feature pointer, missing tasks, stale plan, disabled extension, interrupted run and uninstallation. Repeat after upgrading Spec Kit. Pin reviewed release artifacts and compare the generated skill and workflow diffs. Keep rollback as simple as disabling the extension and invoking the CLI directly.

The command names and event wiring above are proposals. No extension or preset was installed. The supplied prototype implements only preflight, plan, judge, a synthetic demo and tests.
