# Opportunity won → customer kickoff

[Setup and one-command run](../README.md#run-the-live-sales-cloud-lab) · [Business rule](../force-app/main/default/classes/OpportunityKickoffHandler.cls) · [Required evidence](contract.json) · [Observation logic](checks.mjs)

## What the rule means

Only an update from an open stage to a won stage qualifies. Inserting a won record or moving directly from a lost stage to a won stage does not qualify. Assign one Task to the new Opportunity owner, with the subject “Schedule customer kickoff”, status “Not Started” and a due date of tomorrow in the editing user's time zone. Tomorrow means the next calendar day, including weekends. The Opportunity close date is deliberately different.

The trigger uses system mode to see existing Tasks across owners. This makes it unsuitable for direct production deployment without a sharing and authorization review. The example recognizes a kickoff by Opportunity and subject, including completed or archived matches. A matching manual Task suppresses creation. A renamed or deleted one may be created again after reopening. For a stronger business guarantee, design a durable operation key and test its transaction semantics.

## What happened in the live lab

The initial end-to-end run used a one-day Salesforce Developer scratch org, API 67.0 and headless Chromium. All 17 required observations passed. The runner then evaluated a deliberately broken deployment that used two days instead of one. Each entry path detected the wrong due date. This is one controlled experiment, not a statistical reliability claim.

| Route | Correct rule | Two-day fault | What caught it |
| --- | ---: | ---: | --- |
| Native Apex | 5/5 passed | 3 failed | Owner transition, bulk and per-opportunity assertions |
| Direct REST | 9/9 passed | 5 failed | Won, repeat, reopen, re-win and parallel writes |
| Lightning | 3/3 passed | 1 failed | Browser saved successfully but the resulting Task date was wrong |

The faulty run returned exit 1 and nine findings. After restoring the one-day rule, a fresh checkout passed 50 offline tests and all 17 live checks against the restored org. The server-side assertion checks and the two external routes use different implementations. REST and Lightning deliberately share the same record observer. These are three paths, not three independent implementations of the expected rule.

## Why use all three?

**Apex** isolates fixtures and rolls back its tests. It checks alternate ownership, completed Task preservation, negative transitions and 200 wins in one transaction. The bulk test limits queries and DML. No SfCheck package is required. [Apex tests](../force-app/main/default/classes/OpportunityKickoffTest.cls)

**REST** persists real records through the Salesforce API and reads them in subsequent transactions. The harness repeats the request, reopens and wins again, and compares the original Task ID. It sends two client requests concurrently and requires both to succeed with one resulting Task. The server may serialize them. This does not establish arbitrary concurrency safety.

**Lightning** authenticates through the local CLI session, edits a real Opportunity in Chromium, reloads it, and checks the Stage field on Details. A separate API read checks the Task. This path covers a single scratch user and the English standard layout. It does not prove the seller can see the Task in a related list or that a restricted identity is denied access.

The REST route also inserts a second Task on purpose. The control passes only if the observer rejects exactly that duplicate. REST and Lightning delete their own synthetic Opportunities and check that no active parent or linked Tasks remain. Soft-deleted data can remain in the recycle bin. If a run is interrupted, discard the dedicated scratch org.

## Reproduce the pressure test

1. Start with a clean disposable clone and new scratch org. Establish a passing baseline with `npm run sales -- kickoff-lab --deploy`.
2. In OpportunityKickoffHandler.cls only, change `Date.today().addDays(1)` to `Date.today().addDays(2)`. Leave the checks and contract unchanged.
3. Run the same command. Require exit 1, failures in all three paths, and task-date in the external diagnostics. Deployment failures, skipped tests and timeouts do not count as detection.
4. Restore the original line, redeploy and require all 17 checks to pass again. Use the same checkout for source tracking. If Salesforce flags conflicts, inspect them or recreate the disposable org instead of forcing an overwrite.
5. As a second exercise, remove only the deduplication check. Look for a changed Task count after re-winning and failures in the native replay scenarios.

## Adapt the pattern to another workflow

For a Stage change that should emit an integration message, keep the UI and REST entry points. Add an isolated receiving service with an independently queryable event log. Correlate by a synthetic run ID, assert the payload and destination, and test an interrupted delivery. For asynchronous work, poll a bounded interval until the expected state appears, then observe a defined duplicate-detection window. The current lab intentionally tests a synchronous trigger.

1. Put the business decision and a plausible counterexample into the feature spec. Assign a stable claim ID.
2. Declare each required environment and its case names in contract.json. Update the Apex method inventory in apex.mjs when the class changes.
3. Replace fixture creation and cleanup in org.mjs with operations scoped to synthetic IDs. Keep scratch-only guards and avoid raw authentication output.
4. Replace the browser interaction in lightning.mjs and the independent observations in checks.mjs. Preserve the rule that a returned success message alone is insufficient.
5. Add offline tests for malformed results, wrong identity, missing cases and incorrect business state. Introduce a realistic fault in the disposable org and prove the new check detects it.

## Operational limits

The tool uses the Salesforce CLI's local identity and @salesforce/core. Never log frontdoor URLs, run browser tracing during sign-in or publish raw CLI reports. It cannot attest to source provenance, isolate an untrusted candidate, verify restricted profiles, test arbitrary automation or authorize a release. The offline GitHub workflow requires no org access. Run live checks only from a reviewed checkout with an explicitly authorized disposable org.
