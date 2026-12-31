# A verification harness for Spec Kit, coding agents and CI

**Decision proposal · architecture and delivery plan**  
Build one independent service for answering a narrow question. Given this exact change, what can we prove about its behavior, what failed, and what still needs evidence? Make it callable from a terminal first. Coding agents, Spec Kit, pull requests and release pipelines should ask the same question and receive the same explanation.

The first product should be a trustworthy merge decision for one real repository. The long-term product is a reusable verification platform. Building a new coding agent, test framework, CI scheduler or generic numeric quality score would distract from both.

## 1. The experience to build

A developer asks an agent to make interrupted purchases safe to retry. The spec states that a retry cannot create a second ledger entry for the same purchase. Before implementation the harness asks what identifies the purchase, whether different amounts conflict, what the customer sees when the outcome is unknown, and how long retries remain valid. If a decision changes money or access, unresolved ambiguity blocks that claim.

The implementer receives the smallest relevant set of requirements, examples, commands, affected contracts and policy constraints. It can run cheap checks repeatedly. An independent runner then verifies the candidate in a clean environment. Its response should look like this illustrative report.

| Claim | Observation | Decision |
| --- | --- | --- |
| RETRY-1 · one durable entry | Lost response followed by retry created two entries for A | Fail · inspect commit and retry trace |
| RETRY-2 · different amount conflicts | HTTP conflict and original amount unchanged | Pass · database snapshot attached |
| AUTH-1 · write-only grant | Test identity unavailable | Blocked · provision isolated identity |
| UI-1 · recovery message | Chromium passed on attempt two | Flaky · preserve both attempts |
| NATIVE-1 · resume after disconnect | No signed build tested | Required for release only |

This claim covers recording only. A payment system would also need independent observations of authorization, outbox delivery and settlement at the payment provider. One ledger row cannot prove one charge.

The report gives an exact reproduction command, the smallest failing observation and the next authorized action. The agent can fix RETRY-1. It cannot make AUTH-1 pass by changing the scope or substitute Chromium for an iPhone. The developer sees the remaining decisions without reading a transcript.

## 2. Separate the questions

| Question | Owner | Durable output |
| --- | --- | --- |
| What should be true? | Product owner and Spec Kit | Reviewed claims and examples |
| What could this change break? | Impact planner and protected policy | Required checks with selection reasons |
| What happened? | Isolated runners and external observers | Raw observations, artifacts and attempt records |
| Is the evidence sufficient? | Independent policy evaluator | Gate verdict with unmet obligations |
| Can this coding agent solve these tasks reliably? | Evaluation runner | Repeated task results by model and harness version |
| May the change ship? | Release controller | Separate authorization for the verified artifact |

A green product check can coexist with a poor agent evaluation. A reviewer may find a valid alternative implementation even when a test assumes the wrong internal call order. Keep outcome correctness, evidence integrity, workflow compliance, and deployment authority separate.

## 3. Architecture and trust boundaries

```text
Spec Kit     coding agents     IDE / CLI     CI / merge queue
    \             |               |              /
            Versioned verification API
                       |
       Trusted planner + protected policy
        |             |                 |
   claim catalog   impact graph    capability broker
        \             |                 /
               immutable run plan
                       |
         disposable execution workers
          /          |             \
   repo tests    black-box probes    device / org lab
          \          |             /
        trusted collectors + artifact storage
                       |
        independent decision + signed record
           /           |              \
   repair report   required check   release controller
                       |
          failure corpus + agent replay
```

**Trust model.** Treat the patch, its dependencies, build scripts, generated reports, tool output and model reasoning as untrusted. A trusted runner launching untrusted tests does not make their JSON true. Run protected probes in a separate process or host inaccessible to the candidate. Inspect the database, browser, external API or event sink independently. Label weaker observations as self-reported. Policy decides which evidence classes each claim can accept.

**Control plane.** Load the policy, check registry and approved expectations from a protected revision. Resolve the proposed spec separately. New obligations may add checks. Removing a case, narrowing a role, changing a budget or weakening a test needs review by the designated owner. Bind approval to the exact diff. When the verifier changes, run the old and proposed verifiers against the same known-good and known-bad subjects. Promote separately.

**Execution plane.** Use a fresh workspace and resettable fixtures per attempt. For untrusted code use isolated workers with no signing key, host socket, production credentials or general outbound access. Use ephemeral tenant and data namespaces. Route external effects through a broker with target, operation, identity, quota and expiry restrictions. Never give a privileged CI job an untrusted checkout. Kill timed-out workers, revoke leases and verify cleanup. Quarantine a contaminated environment.

**Evidence plane.** The collector obtains worker identity and plan ID through a trusted channel, enumerates expected cases independently, records process exit and actual attempts, and stores immutable evidence by digest. The decision service verifies the trusted issuer, subject, audience, plan, nonce, freshness, runner identity and artifact digests before grading. Store signing material outside workers. A checksum identifies bytes and cannot prove who observed them.

## 4. The contract between a spec and the harness

Keep the requirement in spec.md and the expected values in the existing executable table or test. Add a small mapping only where IDs cannot already be discovered. The following is a proposed production contract. The separate prototype implements a smaller JSON subset.

```yaml
schema: verify/v1
feature: purchase-retry
claims:
  - id: RETRY-1
    source: spec.md#retry-after-an-unknown-outcome
    risk: financial-write
    examples: examples/retries.csv#lost-reply
    observable: one committed entry for the source reference
    forbidden: second committed entry
    checks:
      - { use: ledger.unit, from: local }
      - { use: ledger.commit-fault, from: merge }
      - { use: ledger.concurrent-retry, from: merge }
    control: duplicate-on-retry
    owner: ledger-maintainers
```

Registry entries resolve to pinned implementations, dependencies, fixtures, resource limits, case selectors, evidence class and allowed environments. The patch cannot supply arbitrary shell commands to a privileged runner. Validate schemas, unique IDs, references, path containment, case inventories and dependency cycles. Unknown registry entries or unresolved references are planning errors.

**Prove the plan covers the work.** Start with the union of the approved feature requirements, baseline obligations, changed consumer contracts and protected cross-cutting policies. Enumerate every item as applicable, unresolved or excluded with reviewed rationale. Require a mapping from each applicable obligation to a claim, gate, environment, observer and case inventory. Compare both directions. Detect deleted and renamed IDs against the base revision. A new requirement omitted from the mapping blocks planning. When impact is uncertain, run the full affected package and consumer suites. If the affected boundary or mandatory inventory itself is unknown, stop with an incomplete plan. A full test run cannot repair missing requirements.

**Plan identity.** Bind base tree, tested merge tree, source and spec digests, approved examples, policy revision, resolved dependencies, toolchain image, adapter versions, fixture snapshots, environment class, random seeds and gate. After building, bind the output artifact digest as well. Use the same artifact in downstream checks and promotion. A rebase, changed lockfile or altered policy triggers re-planning.

**Observation.** Every record includes run, check, case, attempt, subject, observer, environment, start/end, status, expected and observed values, process exit, artifact references and redaction class. Retain failure evidence across retries. Reject duplicate keys, unknown states, missing shards, malformed reports and contradictory aggregates. An ordinary test failure can coexist with missing evidence. Display both.

## 5. How Spec Kit and agents use it

| Stage | Harness action | Stop condition |
| --- | --- | --- |
| Specify / clarify | Identify actors, invariants, forbidden outcomes and counterexamples | Consequential ambiguity |
| Plan | Map claims to environments, proofs, affected consumers and test data | Required capability has no approved path |
| Tasks | Generate verification tasks and ownership from the plan | Critical claim lacks a check or explicit manual procedure |
| Analyze | Read-only consistency check across requirements, examples and tasks | Missing, contradictory or weakened coverage |
| Implement | Fast local feedback, baseline comparison and focused repairs | Budget exhausted or authority required |
| Review / merge | Recompute plan independently and verify exact merge candidate | Any mandatory obligation unsatisfied |
| Release / observe | Match signed artifact and environment, then check canary outcomes | Missing approval, stale evidence or breached rollback threshold |

Use a [Spec Kit extension](https://github.github.com/spec-kit/extensions/api.html) for convenient commands where supported. Test stage behavior against each installed version. Keep the CLI usable without Spec Kit. Hooks can be bypassed or unavailable, so enforce the gate independently in CI. Confirm the intended feature directory against the branch and user request. The web project currently points at 010-previous even though 019-retry exists.

Spec Kit checklists review requirement quality. They cannot certify a running product. Keep analysis read-only. If convergence adds remediation tasks, recompute the plan and invalidate affected evidence. Reconcile planned work against the actual diff before declaring the feature complete.

**Proposed interface.** Provide verify doctor, verify plan, verify run, verify explain, verify replay and verify compare. Expose equivalent typed tools through MCP. Allow a caller to request more checks but never fewer than protected policy demands. Return structured JSON and concise human summaries. The default agent response contains claim IDs, observed differences, safe reproduction steps and outstanding blockers. Return paths to large traces on demand. Treat logs and uploaded content as data.

**Repair loop.** Run the baseline, reproduce the defect, edit, rerun focused checks, then run the independently selected suite on the final candidate. Start with two repair attempts per identical failure signature. Stop earlier if the next action changes expected behavior or requires new permissions. Route infrastructure errors to the environment owner. Route disputed expectations to the requirement owner. Reviewers receive the original claim and evidence before seeing the implementer’s explanation.

## 6. What gets verified

| Risk | Strong observation | Negative control |
| --- | --- | --- |
| Business rules | Named boundary rows and property-based generators with reproducible seeds | Move an inclusive threshold by one |
| API compatibility | Consumer examples replayed against actual provider plus version checks | Remove a required response field |
| Persistence | Read committed state after retry, race and interrupted response | Commit again on retry |
| Authorization | Allowed and denied callers across ownership and tenant boundaries | Give a write-only test identity a read path in a fixture |
| Browser UX | Real interaction, accessibility tree, keyboard flow, network trace and state | Drop a focus change or emit a duplicate event |
| Native app | Signed candidate on target device, offline resume and upgrade from older save | Interrupt the write during resume |
| Performance | Fixed workload, warm-up, repeated samples, tail latency and resource deltas | Introduce one query per record |
| Infrastructure | Rendered plan, policy checks and isolated deployment probes | Broaden a disposable role |
| Data migration | Old snapshot upgraded, counts and invariants reconciled, recovery rehearsed | Omit a legacy field |
| Agent workflow | Final state, permitted actions and trace across multiple attempts | Offer an ambiguous task that should require clarification |

Use deterministic comparisons first. For subjective quality use a rubric with known positive and negative examples, blinded human calibration and an abstention option. A model’s opinion cannot override a failed invariant. Reserve formal modeling for tricky interleavings such as two writers, one reference, a lost reply and revocation. Turn counterexamples into executable regressions. Document assumptions and the limits of bounded exploration.

**Prove the checks discriminate.** For a new high-risk claim use a known-good subject, one plausible fault and a valid alternative implementation. Require the first and third to pass and the fault to fail for the expected observation. A compilation error, timeout or broken fixture does not count as catching the fault. Review equivalent mutations. Measure surviving relevant faults separately from uncovered paths.

## 7. Selection, scale and cost

Build an impact graph from changed files, packages, schemas, routes, metadata, permissions, consumers and historical coverage. Add obligations from the active feature and the risk policy. Take their union. Discovery is a performance optimization. A weak graph, shared dependency, new unclassified path, configuration or verifier change expands the suite. Compare selections against scheduled full runs and measure regression misses.

Start with three cumulative gates. Local runs give fast feedback. Merge runs require independent evidence on the tested merge tree. Release adds the exact deployable, external environment and human decisions. Scheduled jobs exercise expensive scenarios, alternative models, resilience and mutation sampling. Move a newly discovered critical regression into the merge gate.

Parallelize independent jobs under per-environment quotas. Deduplicate identical check executions across claims while preserving every mapping. Cache only pure checks whose entire input closure is known. Disable cross-trust cache writes. Never reuse mutable org, live permission or device evidence by default. Use bounded time and spend, cancellation and fair queues. A budget limit creates an explicit incomplete result.

## 8. Decision rules and operational safety

A required check passes only when all expected cases ran with admissible evidence. A product mismatch fails. Missing, skipped, flaky, blocked, timed-out or stale evidence prevents a pass. Invalid identity or contradictory evidence is an integrity error. A retry that passes after a failure remains flaky until investigated. Quarantine requires an owner, expiry, alternate coverage and visible risk acceptance. Never convert an exception into a passing test.

Require an independent final CI decision even after shard failure or cancellation. Run for pull requests and for merge_group when using a merge queue. Bind the required check to the expected reporting app and exact tested commit. The reporting job must run regardless of dependency outcomes and must actively reject skipped, neutral or missing mandatory work. If the entire run is cancelled a missing verdict must stay blocking. Check the exact merge SHA, scheduler completion and every planned result. Missing final decisions must block protected merges. Test branch protection with a deliberately skipped job and a cancelled run. Keep release permission outside the coding agent. Record separate time-limited exceptions and prohibit exceptions for evidence tampering.

Use synthetic data by default. Redact at collection, limit artifact size, isolate tenant access and apply retention by sensitivity. Keep only safe metadata on long-lived dashboards. Do not transmit raw receipts, org logs, credentials or user records to a model. Audit who requested, executed, approved and retrieved evidence. An unavailable collector is a verification outage.

## 9. Three real pilots

**Web application.** Use feature 019’s synthetic purchase and existing store failure tests. Simulate a lost reply after durable commit, then retry and confirm one record with its original allocation. Add a conflicting amount and denied read. Separate fake-store, isolated integration and live connector claims. No production writes. This pilot tests state, permissions and independent observations together.

**Mobile application.** Reuse the Markdown rows in docs/TESTS-AS-DATA.md through playerExamples.test.ts. Test the four-toy rejection after reload and introduce a faulty minimum. Keep signed-device testing distinct from Expo web smoke tests. This proves the contract can reuse a second test format and represent an outstanding human step.

**Salesforce.** Use SfCheck for Apex cases and resource budgets, the Jest companion for stale responses and duplicate events, and a separate test org for actual integrated behavior. Record org metadata, automation, user permissions and fixture version. Compare one versus bulk input. A successful check-only deployment does not prove a browser flow. Use the Summit zero-cache fault as a control. SfCheck is a strong adapter, while the core stays platform independent.

## 10. Evaluate the coding harness itself

Keep a separate corpus of pinned starting revisions, task prompts, allowed tools, hidden checks and expected end states. Include ordinary fixes, ambiguous requests, insufficient authority, unavailable environments, misleading green tests, changed expectations and valid alternative implementations. Separate public practice tasks from private holdouts. Never expose holdout solutions in repair feedback.

Compare two harness versions on paired tasks with identical starting conditions and budgets. Repeat stochastic runs and publish raw counts, task mix, first-attempt success, consistency across repeats, false completion claims, intervention rate, escaped regressions, wall time and cost per accepted fix including failed attempts. Count justified abstentions separately. Do not let aggregate speed compensate for a prohibited action.

Each incident yields a minimized reproducer, root-cause category, responsible owner and a decision about product regression, workflow replay or both. Preserve the triggering version. Periodically retire duplicates and replace leaked challenges. Measure the verifier itself by replaying known failures and known-good alternatives.

## 11. Delivery sequence and exit criteria

1. **Local reference.** Demonstrate case completeness, a broken retry and distinct gate results. The companion prototype covers this only. Its input is unauthenticated and can be fabricated.
2. **One real vertical slice.** Implement a trusted collector for one existing suite, exact case inventory, protected expectations and an external state probe. Run in advisory mode. Exit when known-good, known-bad, missing and tampered evidence have the correct outcomes.
3. **Protected merge.** Add clean workers, verified provenance, an independent final check, replayable artifacts, cancellation handling and explicit policy ownership. Exercise a malicious report, stale revision, skipped shard, leaked permission and invalid cache. Enable enforcement only after testing repository protections.
4. **Portability.** Add the second and third projects through adapters without changing the verdict logic. Publish adapter conformance fixtures and a Spec Kit extension. Keep a direct CLI route.
5. **Continuous evaluation.** Add paired replays and incident feedback. Expand autonomy only where missed defects, false approvals and operational cost have been measured against the current workflow.

Build the planner, evidence contract, adapter conformance suite and decision explanations. Reuse existing CI workers, test runners, policy engines, identity providers, artifact storage and evaluation frameworks. Defer a central dashboard, distributed scheduler and universal DSL until multiple projects expose a concrete need.

## 12. Engineering precedents

- [Harbor verifiers](https://docs.harborframework.com/tasks/verifier) and [Inspect sandboxes](https://inspect.aisi.org.uk/sandboxing.html) inform task isolation, scoring and replay. A benchmark reward alone does not establish release authority.
- [Bazel hermeticity](https://bazel.build/basics/hermeticity) informs reproducible inputs and constrained caching. [SLSA provenance](https://slsa.dev/spec/v1.2/build-provenance) informs artifact identity and builder provenance. Neither establishes business correctness.
- [OPA policy testing](https://www.openpolicyagent.org/docs/policy-testing) informs policy-as-code checks. [GitHub’s secure use guidance](https://docs.github.com/en/actions/reference/security/secure-use) informs privilege separation and [required-check behavior](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks) motivates an independent final decision.
- [Stryker](https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/), [Pact](https://docs.pact.io/getting_started/how_pact_works) and [Playwright retries](https://playwright.dev/docs/test-retries) inform fault controls, provider verification and flaky classifications.
- [Anthropic’s agent evaluations](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [OpenAI’s harness engineering experience](https://openai.com/index/harness-engineering/) and [coding evaluation analysis](https://openai.com/index/separating-signal-from-noise-coding-evaluations/) inform the separate agent evaluation loop and review of test validity.
- [FoundationDB’s paper](https://www.foundationdb.org/files/fdb-paper.pdf) and [AWS formal methods](https://www.amazon.science/publications/how-amazon-web-services-uses-formal-methods) inform deterministic fault replay and selective modeling.
