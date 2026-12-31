# Agent verification harness

**[Read the end-to-end guide](END-TO-END.md)** to follow one requirement from the first design question through a real Salesforce fault and repair. The skill can guide a review before coding. Automatic Spec Kit enforcement is still proposed.

## Install the skill

Teach a coding agent to test the outcome of a change, find false positives and flag missing evidence. Works with Spec Kit or your existing test suite. The installer needs Node 22.14+ and has no runtime dependencies.

Run this from the project where you want the skill. The [release archive](https://github.com/evan-hyer/agent-verification-harness/releases/tag/v0.1.0) works directly with npm.

```sh
npx --yes https://github.com/evan-hyer/agent-verification-harness/releases/download/v0.1.0/evan-hyer-agent-verification-harness-0.1.0.tgz install
```

The default destination is `.agents/skills/agent-verification-harness`. Add `--claude` for `.claude/skills` or `--global` for your home directory. The installer refuses to replace a modified skill. To uninstall, remove only that skill's directory after reviewing any local edits.

Open a new agent session and try this prompt.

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

1. At design time ask, “Which broken implementation would still pass this check?” Record observable outcomes and forbidden effects using [the review prompt](DESIGN-REVIEW.md).
2. Inspect the feature explicitly, for example `node preflight.mjs ../my-project specs/001-kickoff design`. This checks document presence without running the target project. Use draft, design or implementation as the final argument.
3. Map each claim to required environments and named checks, as in [the Sales Cloud contract](salesforce/contract.json). Run the live command after implementation. Preserve any failed or missing observation in the task summary.

The CLI works independently of Spec Kit. The preset, extension and trusted CI service in the proposal are design work. They are not installed by this repository.

## Trust boundary

The same authenticated scratch user performs the browser action and reads state through a separate API request. Apex tests use isolated test data. This is useful local evidence with no signing or release authority. The candidate digest covers local force-app file paths and bytes. It does not attest to the deployed org. A person who controls the runner or contract could fabricate a pass. Keep the policy, observer and signing identity independent before relying on results for protected merges.

[Local decision engine and JSON format](ENGINE.md) · [Engineering precedents](ARCHITECTURE.md#12-engineering-precedents)
