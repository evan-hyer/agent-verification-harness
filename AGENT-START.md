# Start here, coding agent

For a worked example from requirements through verification and repair, see [the end-to-end guide](END-TO-END.md). For a planning-only request, use the design review before implementation.

Use this guide to try the harness, design verification for a feature, or run the Sales Cloud lab. Follow the user's scope and the target project's instructions. **If given only this link, run the offline walkthrough.** A link alone grants no permission to deploy, access an org, edit another project or publish anything.

## Choose the requested task

| User intent | Where to start |
| --- | --- |
| “Show me how this works” | Run the offline walkthrough |
| “Apply this to my feature” | Start with the feature review below. The Salesforce sample is optional |
| “Test the Sales Cloud example” | Run the live lab only with an authorized disposable scratch org |

If you need the files, clone into a separate working directory. Reuse an existing checkout when available. Run commands from the harness root. Record the revision and review the code before using any authenticated tools.

```sh
git clone https://github.com/evan-hyer/agent-verification-harness.git
cd agent-verification-harness
git rev-parse HEAD
```

## Offline walkthrough

Use Node 22.14 or later and npm. No Salesforce account is needed.

```sh
node demo.mjs
npm ci --ignore-scripts
npm test
```

Read the six demo results. The correct ledger passes locally and leaves merge and release incomplete. The faulty ledger accepts a retry but creates a second entry, so all three gates fail. The demo exits zero when those predictions hold. Explain which observation caught the bug and which evidence is still missing. Report the actual test totals. If package installation is unavailable, run the dependency-free demo and `node --test verify.test.mjs` and identify the suites you could not run.

## Apply the approach to a feature

1. Identify the requested behavior, target repository, active feature and existing test commands. Read the target's instructions and relevant examples. Keep its existing runner and conventions. For a design-only request, stop after producing the verification plan.
2. Ask **“What broken implementation could still pass my proposed check?”** For example, seeing a successful save cannot establish that exactly one follow-up Task exists. Query the committed records and compare their identity across a retry.
3. For each important claim, record the actor, starting state, real entry point, expected result, forbidden effect, independent observation, required environment and one plausible fault. Link the original requirement. Flag material ambiguity instead of inventing expected behavior.
4. If implementation is requested, reproduce the failure or capture a baseline. Add the smallest check that can distinguish correct behavior from the fault. Exercise the actual entry point. In an isolated fixture, demonstrate that the check rejects a known bad outcome for the intended reason. Restore it and rerun. A timeout or compilation failure cannot establish detection.
5. Compare required and executed cases. Report absent, skipped or flaky evidence explicitly. Never weaken an expectation to make a run green. If verification needs an unavailable environment, finish the checks you can run and identify the remaining gap.

### With Spec Kit

Read [DESIGN-REVIEW.md](DESIGN-REVIEW.md) during specification or planning. If the feature directory is known, replace both example paths before running this optional read-only probe.

```sh
node preflight.mjs ../my-project specs/001-kickoff design
```

Use `draft` for the spec, `design` for spec and plan, or `implementation` for spec, plan and tasks. Resolve any feature-pointer mismatch before editing. Document presence alone proves no behavior. Put claim IDs in the spec, observers and environments in the plan, and named checks in tasks. See [SPECKIT.md](SPECKIT.md) for optional integration patterns. No extension installation is required.

### With another coding harness

Start with [ENGINE.md](ENGINE.md) and [contract.json](contract.json). The planner enumerates required cases. Your adapter runs the target project's tools and converts their observations to evidence. The judge compares that evidence with the plan. Editing a contract alone does not create a runner. Use [salesforce/checks.mjs](salesforce/checks.mjs) as an example of separating actions from observations.

## Live Sales Cloud lab

The included runner tests the bundled Opportunity workflow only. Use a reviewed checkout, Salesforce CLI, installed npm dependencies and an explicitly authorized disposable English-language scratch org. If the user requests a new org, follow [the setup guide](README.md#run-the-live-sales-cloud-lab) with the authorized Dev Hub. Never infer the target from a default org. Do not request tokens or passwords in chat.

Install Chromium with `npx playwright install chromium`. Replace `kickoff-lab` with the approved scratch alias. Choose **one** command.

- To deploy the sample and test it with deployment permission, run `npm run --silent sales -- kickoff-lab --deploy`.
- To test an existing installation, run `npm run --silent sales -- kickoff-lab`.

Both commands write and delete synthetic data. Neither is a read-only probe. Inspect the exit code and JSON. Expect five Apex, nine REST and three Lightning checks for this version. Confirm cleanup. If interrupted, report unfinished cleanup. Never delete a pre-existing org. Keep credentials, session URLs, raw logs and record IDs out of the report.

| Exit | Interpretation |
| --- | --- |
| 0 | Required local observations passed. No release authorization |
| 1 | A business assertion failed. Inspect report.findings and diagnostics |
| 2 | Evidence is incomplete. Identify missing cases and execution errors |
| 3 | Setup or validation failed. Inspect the top-level error |

See [salesforce/LAB.md](salesforce/LAB.md) for the controlled fault experiment. Only deliberately deploy broken behavior when the user has authorized that experiment in a disposable environment.

## Return a short report

- **Claim** — What user outcome did you check?
- **Evidence** — Which revision, commands, environments and case counts support the result? Was this candidate deployed by the run?
- **Pressure test** — Which bad outcome did you detect, or what remains untested?
- **Verdict** — What passed, failed or remains incomplete? Include cleanup status for live runs and the next concrete action if blocked.

Keep the conclusion within the evidence. A successful sample does not verify the user's own application.
