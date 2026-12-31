# Verification harness reference kit

Start with [the architecture](ARCHITECTURE.md), [the design review prompt](DESIGN-REVIEW.md), [Spec Kit integration](SPECKIT.md) and [independent review](REVIEW.md).

## Run locally

Tested on Windows with Node 26.15.1. No package installation, account, network or org is needed.

```powershell
cd agent-verification-harness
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

## Security boundary

This is a local comparison tool. Anyone able to write the input can fabricate passing observations. It has no authenticated collector, sandbox, CI integration, real adapter, signing service, network service, actual deployment or release privileges. Even a release-labeled pass is local and unauthenticated. Never use it as a protected status check. The planning and verification commands described in ARCHITECTURE.md beyond this subset are proposed interfaces.
