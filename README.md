# Agent verification harness

[Compare benchmark results](https://evan-hyer.github.io/agent-verification-harness/#benchmarks) · [MIT licensed](LICENSE) · [Spec Kit preset](speckit/README.md)

Carry a small set of reviewed examples from a feature request to the tests that prove it works. With supported Spec Kit projects, use the same Codex commands you already use. [Follow a Salesforce example](END-TO-END.md) from the first design question through a real fault and repair, or [see the sources behind the design](REFERENCES.md).

## Catch a passing suite that missed a charge

The [ledger experiment](verify.test.mjs) deliberately drops the lost-reply case. The remaining check passes against a ledger that can charge twice. With [reviewed examples](examples/ledger.json), the same run is **incomplete** and names the missing case. Restore the case and the broken ledger **fails**. Repair the ledger and both checks **pass**. Run the ordinary test suite to reproduce it offline.

Contracts may now include [structured examples and an independent baseline](ENGINE.md#reviewed-examples). The seven existing Spec Kit stages ask agents to use these checks when available. A trusted workflow must invoke the verifier to enforce them. No extra feature documents are required.

## Install the skill

Maintainers can follow the [Release Please and npm publishing guide](RELEASING.md).

The standalone skill needs Node 22.14+ and has no npm runtime dependencies. Version 0.2.0 also includes a [Spec Kit preset](SPECKIT.md). To activate it, install from the project root with the matching trusted `specify` CLI on PATH. Supported projects use Spec Kit 1.1.3 or 1.5.1 with a single Codex integration and PowerShell or Bash scripts.

**For the Spec Kit integration, use 0.2.0 or later.** If the [npm registry](https://www.npmjs.com/package/@evan-hyer/agent-verification-harness) still lists 0.1.0, that version installs only the standalone skill. To use this checkout immediately, run the following from your target project, substituting your clone's location.

```sh
node /path/to/agent-verification-harness/bin/agent-verification-harness.mjs install
```

For the published npm version, use the same install command as before.

```sh
npx @evan-hyer/agent-verification-harness install
```

The default destination is `.agents/skills/agent-verification-harness`. Unmodified 0.1.0 and 0.2.0 standalone installs can upgrade in place. To update an existing preset, back up edits, remove the old preset with Spec Kit and rerun the installer. The installer refuses to overwrite edited skill files. A project with a missing CLI, customized Spec Kit commands or an unsupported configuration keeps the standalone skill and gets a reason for the skipped preset. `--claude` and `--global` select standalone installs only. See [compatibility and removal](SPECKIT.md#installation-and-removal).

Skills.sh users can also install with `npx skills add evan-hyer/agent-verification-harness`. Both routes include the same offline scripts. Only the npm installer attempts automatic preset setup.

Open a new session. If the installer reported a preset installation, [use your normal Spec Kit workflow](#use-it-with-spec-kit). To try the standalone skill, ask your agent the following.

> Use $agent-verification-harness to review my checkout retry workflow. What could still be broken if the API returns success? Show the smallest test that would catch it, run the authorized checks and tell me what remains unverified.

Run `node .agents/skills/agent-verification-harness/scripts/demo.mjs` for an offline demonstration. The install includes the local decision engine, example contract and ledger demo. Clone the full repository for the live Salesforce lab. Read the [skill instructions](skills/agent-verification-harness/SKILL.md) before installing.

## Start without installing a skill

**[Give this guide to your coding agent](AGENT-START.md)** or paste the following prompt into its chat.

> Read https://raw.githubusercontent.com/evan-hyer/agent-verification-harness/main/AGENT-START.md and run the offline walkthrough. Explain which bug the harness catches. Then suggest one workflow in my project to verify the same way. Do not edit my project or access Salesforce.

For a specific feature, replace the last two sentences with “Design a verification plan for [feature]. Identify a plausible false positive and the evidence needed to rule it out. Stop before editing.”

Can an agent prove a business workflow worked? This repository runs the same Sales Cloud rule through Apex, REST and a real Lightning browser session. It checks the resulting records, detects missing evidence and reports what failed in JSON.

**The example** — When an open Opportunity moves to Closed Won, its owner gets one “Schedule customer kickoff” Task due tomorrow. Retrying the update or reopening and winning again must keep the original Task.

[Live experiment and pressure tests](salesforce/LAB.md) · [Design review prompt](DESIGN-REVIEW.md) · [Spec Kit integration](SPECKIT.md) · [Architecture](ARCHITECTURE.md) · [Independent review](REVIEW.md)

## Try it without Salesforce

Use Node 22.14+ and npm. The small ledger demo works with Node alone. It shows how an accepted retry can hide a duplicate write and why a local pass can still leave release evidence incomplete.

```sh
git clone https://github.com/evan-hyer/agent-verification-harness.git
cd agent-verification-harness
node demo.mjs
npm ci
npm test
```

The demo exits zero when the expected successes **and** intentional failures occur. GitHub Actions runs the offline suite and demo without Salesforce credentials.

In a full Git clone, `npm test` also [benchmarks both revisions](ENGINE.md#benchmark-updates) on the same verifier, installer and simulated Sales Cloud scenarios. The summary separates fixes, regressions and new coverage. A single candidate miss fails the check even if the total score improved.

## Run the live Sales Cloud lab

Use a current Salesforce CLI, an authenticated Dev Hub with scratch capacity, and the dependencies above. Tested with Node 26.15.1 and Salesforce CLI 2.162.7 on Windows. Use a newly created, disposable English-language scratch org with the supplied definition. If your Dev Hub is already authenticated, skip login and substitute its alias for my-hub.

```sh
sf org login web --alias my-hub
sf org create scratch --target-dev-hub my-hub --definition-file config/project-scratch-def.json --alias kickoff-lab --duration-days 1 --wait 10
npx playwright install chromium
npm run sales -- kickoff-lab --deploy
```

The last command deploys the sample trigger and runs all three paths. For subsequent checks of the installed version, run `npm run sales -- kickoff-lab`. Both modes write synthetic fixtures and check cleanup. Use a dedicated org even if you already have a scratch org. The sample runs system-mode automation and is meant for this lab only.

| Path | What the lab measures | Expected checks |
| --- | --- | ---: |
| Apex | Transaction behavior, owner change, 200 opportunities, resource limits and replays | 5 |
| REST | Committed records, lost sale, retry, parallel requests, duplicate detection and cleanup | 9 |
| Lightning | Initial state, browser edit and saved stage with independent record checks, cleanup | 3 |

After inspecting the results, delete only the scratch org you created for the lab.

```sh
sf org delete scratch --target-org kickoff-lab
```

## Use it from a coding agent or CI

Run `npm run --silent sales -- kickoff-lab --deploy` from the repository root. Read the process exit code and parse stdout as JSON. Keep raw Salesforce CLI output and browser sessions private. Never give credentials to an untrusted PR checkout.

| Exit | Meaning | Next action |
| --- | --- | --- |
| 0 | All required observations passed | Report the scope and remaining limits |
| 1 | A business assertion failed | Inspect report.findings and diagnostics, then reproduce |
| 2 | Required evidence is missing or incomplete | Repair the environment or adapter and rerun |
| 3 | Setup, identity, deployment or input validation failed | Check the explicit alias, CLI and contract |

For a valid run, use `report.verdict`, `evidence.results`, `diagnostics` and `deployedByRun`. Invalid setup returns a top-level verdict and error. [AGENTS.md](AGENTS.md) supplies an agent handoff. [The lab guide](salesforce/LAB.md) shows how to add a workflow and challenge the verifier.

## Use it with Spec Kit

Try `$speckit-specify Create a kickoff Task when an open Opportunity is won.` Review the examples in the story. Should correcting a previously lost deal also create a Task? The answer changes the required test even though both deals finish in Closed Won.

The preset carries case names and source paths through planning, task generation and implementation. The agent uses existing project checks and reports any missing evidence in its normal response. There is no additional verification command or approval form. [See the stage-by-stage walkthrough](SPECKIT.md) and [implementation plan](PLAN.md).

This integration guides an agent. It does not execute tests at install time, enforce coverage, protect files against future edits or grant release authority.

## Trust boundary

The same authenticated scratch user performs the browser action and reads state through a separate API request. Apex tests use isolated test data. This is useful local evidence with no signing or release authority. The candidate digest covers local force-app file paths and bytes. It does not attest to the deployed org. A person who controls the runner or contract could fabricate a pass. Keep the policy, observer and signing identity independent before relying on results for protected merges.

[Local decision engine and JSON format](ENGINE.md) · [Engineering precedents](ARCHITECTURE.md#12-engineering-precedents)
