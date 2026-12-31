# Where the design came from

Start with the question that prompted the project. What would an agent have to show you before you would let it finish a task without supervision? These sources informed different parts of our answer. The [design](ARCHITECTURE.md) and [implementation guide](SPECKIT.md) distinguish working features from proposals.

## What should count as correct?

- **Mohith Shrivastava, 2026 developer workflow retrospective on LinkedIn.** The original discussion supplied the post without a permalink. His examples of inspecting browser behavior, resource use and agent transitions prompted us to ask for measurable outcomes during requirements discovery. His discussion of delegated access and formal verification also shaped the longer-term research questions.
- **Matteo Vaccari, [Tests as Data](https://martinfowler.com/articles/tests-as-data.html), published on Martin Fowler’s site.** Put decisions where a domain expert can challenge them. Keep the runner separate. Use a table for independent cases and a sequence when earlier actions matter. A deliberately introduced error can expose a weak test. It takes domain knowledge to decide whether the expectation is right.
- **[.NET Tests as Data](https://github.com/evan-hyer/dotnet-tests-as-data) and [Salesforce Tests as Data](https://github.com/evan-hyer/salesforce-tests-as-data).** These projects explore the same separation in two ecosystems. If a project already owns an executable table, refer to its named rows from the spec and tasks. Copying expected values into another document creates two places for policy to drift.
- **[SfCheck design and prior art](https://github.com/evan-hyer/apex-unit-testing-pattern/blob/main/docs/design.md) and [Salesforce patterns](https://github.com/evan-hyer/salesforce-patterns).** Named cases, typed inputs, readable differences and isolation informed the adapter design. See [xUnit theory data](https://xunit.net/xunit.analyzers/rules/xUnit1042), [NUnit case sources](https://docs.nunit.org/articles/nunit/writing-tests/attributes/testcasesource.html), [multiple assertions](https://docs.nunit.org/articles/nunit/writing-tests/assertions/multiple-asserts.html) and [pairwise cases](https://docs.nunit.org/articles/nunit/writing-tests/attributes/pairwise.html). SfCheck is optional.

## Where should the agent encounter those decisions?

[GitHub Spec Kit](https://github.com/github/spec-kit) provides the workflow. The [customization guide](https://github.github.com/spec-kit/how-to/customization.html), [preset overview](https://github.github.com/spec-kit/presets/overview.html) and [preset API](https://github.github.com/spec-kit/presets/api.html) informed the choice to compose guidance into existing stages. We also considered [extension hooks](https://github.github.com/spec-kit/extensions/api.html), [extension development](https://github.github.com/spec-kit/extensions/developing.html) and [workflow steps](https://github.github.com/spec-kit/workflow-steps/types.html). A prompt can guide a decision. An independent check must enforce any mandatory release rule.

For maintainers, inspect the [Codex integration](https://github.github.com/spec-kit/integrations/codex.html), [environment variables](https://github.github.com/spec-kit/env-vars.html) and [converge instructions](https://github.com/github/spec-kit/blob/main/templates/commands/converge.md). When diagnosing compatibility, start with the exact upstream implementation.

| Spec Kit | Preset validation | Generated skills |
| --- | --- | --- |
| 1.1.3 | [Manifest](https://github.com/github/spec-kit/blob/v1.1.3/src/specify_cli/presets/_manifest.py) | [Renderer](https://github.com/github/spec-kit/blob/v1.1.3/src/specify_cli/presets/_manager_skills.py) |
| 1.5.1 | [Manifest](https://github.com/github/spec-kit/blob/v1.5.1/src/specify_cli/presets/_manifest.py) | [Renderer](https://github.com/github/spec-kit/blob/v1.5.1/src/specify_cli/presets/_manager_skills.py) |

The [Agent Skills specification](https://agentskills.io/specification), [Codex skills guide](https://developers.openai.com/codex/skills/) and [VS Code context engineering guide](https://code.visualstudio.com/docs/agents/guides/context-engineering-guide) informed skill discovery and how much context to include at each stage. The distribution model follows npm’s [package metadata](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/), [npx](https://docs.npmjs.com/cli/v11/commands/npx/), [login](https://docs.npmjs.com/cli/v11/commands/npm-login/) and [publish](https://docs.npmjs.com/cli/v11/commands/npm-publish/) documentation.

## Which evidence is persuasive?

| Source | Design consequence |
| --- | --- |
| OpenAI, [Harness engineering](https://openai.com/index/harness-engineering/) and Anthropic, [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) | Give agents ways to inspect the application. Separate the final observed state from the agent’s explanation. |
| [Harbor verifiers](https://docs.harborframework.com/tasks/verifier), [Inspect sandboxes](https://inspect.aisi.org.uk/sandboxing.html) and [Bazel hermeticity](https://bazel.build/basics/hermeticity) | Identify who runs the checks and which state they can observe. Record environmental dependencies that prevent reproduction. |
| [Pact verification](https://docs.pact.io/getting_started/how_pact_works) and [Playwright retries](https://playwright.dev/docs/test-retries) | Distinguish an interface promise from a full journey. Keep a first failure visible even when a retry succeeds. |
| [Stryker mutant states and metrics](https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/) | Check whether the relevant assertion detects the seeded defect. A crashed runner is inconclusive. |
| Salesforce, [UI testing with UTAM](https://developer.salesforce.com/blogs/2022/05/run-end-to-end-tests-with-the-ui-test-automation-model-utam), [Flow actions](https://developer.salesforce.com/docs/platform/api-action/guide/actions-obj-flow.html) and [record-triggered flows](https://trailhead.salesforce.com/content/learn/modules/record-triggered-flows/get-started-with-triggered-flows) | Choose the entry point that exercises the claim. A direct invocation, a committed record change and a Lightning interaction answer different questions. Our browser example uses Playwright. |

See the [Salesforce verification starter](https://github.com/evan-hyer/salesforce-verification-starter) for a downstream adoption example. Private application exercises also informed the distinction between local evidence and live service acceptance. Their environments and data stay outside this repository.

## How would we know that the agent improved?

- OpenAI’s [skill evaluation guide](https://developers.openai.com/blog/eval-skills) and [coding evaluation analysis](https://openai.com/index/separating-signal-from-noise-coding-evaluations/) informed the proposal to compare matched tasks, preserve traces and count false claims of completion separately from implementation defects.
- [SWE-bench Verified](https://www.swebench.com/verified), its [introduction](https://openai.com/index/introducing-swe-bench-verified/) and [later reassessment](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/) illustrate why maintainers should audit task wording, hidden assumptions and test quality before trusting an aggregate score.

## What would higher autonomy require?

These are research influences. Installing the skill confers no release authority, signed provenance or mathematical guarantee.

- **Identity and trust.** Google’s [secure AI agents](https://research.google/pubs/an-introduction-to-googles-approach-for-secure-ai-agents/), [AWS serverless agent guidance](https://docs.aws.amazon.com/pdfs/prescriptive-guidance/latest/agentic-ai-serverless/agentic-ai-serverless.pdf#page=49) and GitHub’s [secure use of Actions](https://docs.github.com/en/actions/reference/security/secure-use) informed the separation of implementation, observation and approval privileges.
- **Evidence and enforcement.** SLSA’s [build provenance](https://slsa.dev/spec/v1.2/build-provenance) and [artifact verification](https://slsa.dev/spec/v1.2/verifying-artifacts), Open Policy Agent’s [policy tests](https://www.openpolicyagent.org/docs/policy-testing) and [decision logs](https://www.openpolicyagent.org/docs/management-decision-logs), and GitHub’s [required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks) explain why an independent gate needs to know which revision produced evidence and which policy accepted it.
- **Critical invariants.** [Formal methods at AWS](https://www.amazon.science/publications/how-amazon-web-services-uses-formal-methods), [AWS architecture guidance](https://aws.amazon.com/blogs/architecture/lets-architect-well-architected-systems/) and the [FoundationDB paper](https://www.foundationdb.org/files/fdb-paper.pdf) inspired separate proposals for modeling allowed transitions and replaying failures under controlled conditions.
