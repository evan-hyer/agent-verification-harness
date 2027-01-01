# Verification harness reference kit

Start with [the architecture](ARCHITECTURE.md), [the design review prompt](DESIGN-REVIEW.md), [Spec Kit integration](SPECKIT.md) and [independent review](REVIEW.md).

## Run locally

Tested on Windows with Node 26.15.1. No package installation, account, network or org is needed.

```powershell
 # Run from the repository root
node --test verify.test.mjs
node demo.mjs
node verify.mjs plan contract.json ('a' * 64) merge
```

The demo runs a synthetic in-memory ledger twice, once with correct behavior and once with an intentional duplicate-write defect. It discards the first response and checks durable-in-process state after retry. There is no actual durable database. The correct example passes locally and remains incomplete at merge and release. The faulty example fails at all three gates. The demo exits zero when all six outcomes match these predictions, including the expected failures.

## What is implemented

- contract.json declares the obligation inventory and the example checks that cover it. In production, obtain the approved inventory independently. Someone editing both lists can still omit a requirement.
- verify.mjs plans cumulative gates and compares results against the exact case inventory. The CLI takes a contract path, 64-character lowercase hexadecimal candidate digest and gate. The judge command takes an additional JSON evidence path. The caller supplies the candidate digest independently of the evidence. The demo binds only the ledger source and fault flag.
- The evidence object contains version 1, contract digest from plan, candidate digest, gate and results. Every result has check, case, environment, runner and status. See demo.mjs for code. Supported statuses are pass, fail, blocked, skipped, flaky and error. The CLI accepts one final status per case. An upstream collector must preserve attempts and classify flaky outcomes.
- Judge exits 0 for a complete local comparison, 1 for a behavioral mismatch, 2 for incomplete evidence and 3 for invalid input. Plan exit 0 only means planning succeeded. The JS API accepts a plan produced in the same process. Use readJson on raw evidence before judge to catch duplicate fields.

## Reviewed examples

Use [the small ledger contract](examples/ledger.json) as a complete example. Omit the examples field to retain legacy behavior. When present, each row has a unique claim and id pair, a nonempty input object, a nonempty expected object (or null for an open decision), and a list of check IDs. Reference the same row from several runners. Keep business values in the row and compare independently observed results in your adapter. The [ledger test](verify.test.mjs) demonstrates the comparison. The generic judge receives statuses, so a dishonest adapter can still report a false pass.

Plan validates mappings in both directions across all gates. Only evidence collection is gate-specific. An unresolved row, absent check, missing case or unrepresented case yields incomplete (exit 2), even if all returned observations passed. Invalid structure or duplicate IDs yield invalid (exit 3). An observed failure takes precedence over incomplete coverage. This checks declared claims only. It cannot infer missing requirements from prose or interpret placeholders inside an expected object.

To protect previously reviewed examples, supply a complete prior contract from a trusted review revision as the fourth argument to plan, or set AVH_APPROVED_CONTRACT to its file path for both plan and judge. Old inputs, expectations and observation paths must be preserved. Additions are allowed. Changed or removed examples require review and yield approval-required. A missing baseline file is invalid. An absent setting means no comparison was made. The approvedContract digest identifies the baseline used, without authenticating who approved it. Keep the verifier and baseline under independent control and avoid logging sensitive inputs.

## Benchmark updates

Run `npm test` in a full clone with release tags. Inspect the summary or open `artifacts/benchmark.json` for each expected and observed outcome, both commit IDs, runtime fingerprints, Node version and a digest of the grading code and fixtures. The report covers the benchmark only. Other tests can still fail.

| Run | Base | Candidate |
| --- | --- | --- |
| Local edits to the [runtime files](benchmark/run.mjs) | HEAD | Working files |
| Clean runtime, push or release | Nearest stable first-parent release tag strictly before the candidate | Checkout |
| Pull request | Exact base commit | Proposed merge result |

To replay two releases in PowerShell, set the refs for the benchmark portion of the ordinary suite. Other tests still exercise this checkout.

```powershell
$env:AVH_BENCH_BASE = 'v0.2.0'
$env:AVH_BENCH_CANDIDATE = 'v0.3.0'
try { npm test } finally { Remove-Item Env:AVH_BENCH_BASE, Env:AVH_BENCH_CANDIDATE }
```

Both snapshots run in separate temporary directories under the same Node executable with a minimal environment. The grader supplies the [contracts and evidence](benchmark/cases.mjs), independent of each snapshot's discovered checks. Correct CLI decisions require the expected exit status, verdict, identity, trust limits and exact findings. Clean cases catch a verifier that blocks everything. Faults include stale evidence, skipped checks, conflicting results, a dropped retry and a removed approved inventory. The installer runs against disposable local files. [Simulated REST and Lightning routes](benchmark/observer.mjs) challenge the real observer with missing, duplicate, replaced, misassigned and late Tasks, lost-sale side effects and a rejected concurrent request.

The gate requires every candidate case to be correct. A false pass accepts bad input or misses a fault. A false block rejects a good case. A wrong finding still fails even when the verdict is right. A missing revision, malformed output or timeout fails the run. The comparison counts cases supported by both versions and records newly covered scenarios separately. The known pre-examples verifier is identified by exact file digest. Its rejections of reviewed inputs receive no credit, even on intentionally invalid inputs.

**Measured on Node 26.15.1 for Windows** with v0.2.0 and v0.3.0. Shared cases rose from 33/34 to 34/34. Invoking an installed verifier through a linked directory used to silently succeed for a missing contract. The newer release returned invalid. All 14 newly supported review cases passed. In one of those, deleting the examples had previously yielded a pass because the older verifier ignored the approval file. The 20 shared evidence cases and 10 simulated observer cases held steady. An independent reviewer found that the first 47 cases missed a verifier that ignored changes to when a check becomes mandatory. The added deferred-check scenario moves a local obligation to release. The intact verifier requires review. A disposable version that ignores this change incorrectly passes and fails the benchmark.

The design separates repairs from preserved behavior, as in [SWE-bench's grader](https://github.com/SWE-bench/SWE-bench/blob/main/swebench/harness/grading.py). The [offline job](.github/workflows/verify.yml) also replays the base branch's suite when available before running pull request scripts. It uses [ordinary pull request permissions](https://docs.github.com/en/actions/reference/security/secure-use) and no Salesforce credentials. Review changes to the workflow and grading inputs. Temporary directories do not sandbox executable code. Only run trusted revisions locally.

This is a finite behavioral sample. It cannot estimate agent quality, speed, cost or live Salesforce performance. Add a paired good case and realistic fault when a blind spot surfaces, then regrade both revisions with the same suite. Compare raw totals across runs only when the suite digest matches.

### Published release comparisons

The [Benchmarks section](https://evan-hyer.github.io/agent-verification-harness/#benchmarks) lets you select adjacent releases, filter changed outcomes and inspect individual findings. Download the JSON for the exact revisions, Node version and suite digest. These are retrospective results. For example, an older release can fail today's gate even if it passed every check when it shipped.

The [Pages workflow](.github/workflows/pages.yml) rebuilds after site or suite changes and after Release Please validates a new GitHub tag. It replays stable tags on the first-parent history with one suite. Publication to npm has a separate approval gate. Site data is generated in the build, without edits to source or manual entry of scores.

## Security boundary

This is a local comparison tool. Anyone able to write the input can fabricate passing observations. The generic reducer has no authenticated collector or signing service. The Sales Cloud adapter supplies local observations only. Even a release-labeled pass is local and unauthenticated. Never use it as a protected status check. The planning and verification commands described in ARCHITECTURE.md beyond this subset are proposed interfaces.
