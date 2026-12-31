# How agent verification works, from requirement to evidence

A seller saves an Opportunity as Closed Won. Lightning shows success. The sales team still misses the kickoff because the Task is due a day late. **What would have caught that mistake?**

We deployed that exact fault in a disposable Salesforce org. The save succeeded. The browser workflow caught the defect because the harness also queried the resulting Task. This guide follows that decision from the first requirements conversation through a failed check and a verified repair.

**What works today.** An agent using the [skill](skills/agent-verification-harness/SKILL.md) can review requirements before coding. The CLI can check an explicit contract for unmapped obligations and missing results. The [Sales Cloud example](salesforce/LAB.md) runs real tests.

**What changes in 0.2.0.** A [Spec Kit preset](SPECKIT.md) carries reviewed examples through existing Codex commands in supported projects. The agent still needs to run the checks. A requirement omitted from both the contract and the tests can escape. A protected requirements inventory and an independent CI decision remain part of the [architecture proposal](ARCHITECTURE.md).

## 1. Follow the lifecycle

```mermaid
flowchart TD
    A[Describe the feature] --> B[Identify an observable outcome]
    B --> C[Challenge it with a plausible fault]
    C --> D{Would the check detect it?}
    D -->|No| B
    D -->|Yes| E[Review the contract and implement]
    E --> F[Run checks and collect observations]
    F --> G{What does the evidence show?}
    G -->|Mismatch| H[Repair and rerun]
    H --> F
    G -->|Missing| I[Report the gap and obtain evidence]
    I --> F
    G -->|Pass| J[Report verified scope for review]
```

The agent or developer coordinates this loop. The decision engine compares observations against the declared cases. The release owner decides what can ship.

## 2. Install the skill or try the demo

Use Node 22.14 or later. The standalone walkthrough works with the [published npm skill](https://www.npmjs.com/package/@evan-hyer/agent-verification-harness). For the integrated Spec Kit steps, [install from the checkout](README.md#install-the-skill) if npm still lists 0.1.0. Run the demo from your target project.

```sh
npx @evan-hyer/agent-verification-harness install
node .agents/skills/agent-verification-harness/scripts/demo.mjs
```

The installer writes to `.agents/skills/agent-verification-harness` by default. Add `--claude` to select `.claude/skills` or `--global` to select your home directory. It refuses to replace a modified skill. The [installer](bin/agent-verification-harness.mjs) copies the instructions, UI metadata, comparison engine, example contract and demo. In a compatible local Codex project it also applies the bundled preset to seven existing Spec Kit skills. It does not connect to Salesforce.

The demo discards a purchase response and retries. Both implementations say the request was accepted. Inspecting entry count reveals the duplicate in the faulty version.

| Demo subject | Local | Merge | Release |
| --- | --- | --- | --- |
| Correct ledger | Pass | Incomplete | Incomplete |
| Duplicate write | Fail | Fail | Fail |

The demo exits zero when all six predictions hold. The correct implementation still lacks integration and device evidence. That distinction is the point of the exercise.

## 3. Ask the agent to review the requirement first

In a new Codex session with the preset installed, start with your usual `$speckit-specify` request. For the standalone skill, try this prompt before implementation.

> Use $agent-verification-harness to review this requirement before writing code. When a seller wins an Opportunity, create a kickoff Task. Identify missing business decisions, propose an independent observation for each outcome and show a broken implementation that would pass a weak test. Stop after the verification plan.

The [skill instructions](skills/agent-verification-harness/SKILL.md) tell the agent when to use this approach. Explicit invocation makes your intent clear. You can also [give an agent the walkthrough directly](AGENT-START.md).

## 4. Turn the conversation into Spec Kit artifacts

The initial request says nothing about reassignment, weekends or reopening. Resolve those questions before accepting a test that encodes a particular policy. Here is how the sample answers them.

| Question | Decision in this example | What to observe |
| --- | --- | --- |
| Which transition qualifies? | Open to won on update | No Task on insert-as-won or lost-to-won |
| Who owns the Task? | The new Opportunity owner | Change owner and stage in one transaction |
| When is it due? | Tomorrow in the editing user's time zone | Choose a close date two weeks away so copying it fails |
| What happens on re-win? | Keep the original matching Task | Compare its ID before and after reopening |

The close-date example shows why this belongs in design. If the fixture closes tomorrow, a broken implementation that copies the close date also passes. Changing the fixture makes the two behaviors distinguishable before any code is written.

| Spec Kit step | What the author or agent records |
| --- | --- |
| Specify and clarify | The decision, actor, forbidden side effects and unresolved questions |
| Plan | The entry point, environment, independent observation and deliberate fault |
| Tasks | Named cases, fixture setup, cleanup and responsible reviewer |
| Analyze | Missing mappings and inconsistent examples |
| Implement and converge | Actual results and any newly required work |

The [preset](SPECKIT.md) puts the review inside the normal workflow. Ask for automated tests explicitly in the story and carry source paths and named examples into the implementation tasks. The [design prompt](DESIGN-REVIEW.md) remains available for standalone work.

## 5. Define the verification contract

A contract links a business claim to an environment and named cases. This minimal illustration checks one REST obligation. The [real contract](salesforce/contract.json) requires three environments.

```json
{
  "version": 1,
  "obligations": [
    { "claim": "opportunity-kickoff", "from": "local", "environment": "scratch-rest" }
  ],
  "checks": [
    {
      "id": "rest", "claim": "opportunity-kickoff", "from": "local",
      "environment": "scratch-rest", "runner": "rest-v1",
      "cases": ["initial", "won", "repeat", "reopen", "rewin", "parallel"]
    }
  ]
}
```

The planner rejects a declared obligation without a matching check. The judge flags a missing result even if all the other cases pass. A contract cannot execute an API call on its own. Each named case needs a runner that observes the application.

## 6. Exercise the Salesforce workflow three ways

Clone the full repository for the lab, or use the [empty DX starter template](https://github.com/evan-hyer/salesforce-verification-starter). Follow [the scratch-org setup](README.md#run-the-live-sales-cloud-lab). With an authorized disposable org named kickoff-lab, run this from the checkout root.

```sh
npm run --silent sales -- kickoff-lab --deploy
```

Omit `--deploy` to exercise an existing installation. Both modes create and delete synthetic records. The example uses system-mode automation and belongs in a dedicated lab.

```mermaid
flowchart LR
    A[Contract] --> B[Apex tests]
    A --> C[REST updates]
    A --> D[Lightning edit in Chromium]
    B --> E[Isolated transaction assertions]
    C --> F[Committed Opportunity and Task]
    D --> F
    D --> G[Reload saved Stage]
    F --> H[Independent API read]
    E --> I[Compare required cases]
    G --> I
    H --> I
```

- **Apex** checks alternate ownership, completed Tasks, negative transitions and a 200-record batch with resource assertions. Test data rolls back.
- **REST** commits synthetic changes and queries the records again. It checks retries, re-wins, a lost sale, two concurrent client requests and a deliberately duplicated Task.
- **Lightning** uses Playwright to change the Stage, save and reload Details. A separate API read checks the Task. The browser and REST paths share this observer and the same scratch identity. They do not independently prove restricted-user access.

## 7. Pressure-test the tests

We changed one line in the scratch deployment, leaving the expected result untouched.

```diff
- Date due = Date.today().addDays(1);
+ Date due = Date.today().addDays(2);
```

| Route | Original rule | Two-day fault | Restored rule |
| --- | ---: | ---: | ---: |
| Apex | 5 passed | 3 failed | 5 passed |
| REST | 9 passed | 5 failed | 9 passed |
| Lightning | 3 passed | 1 failed | 3 passed |
| Total | 17 passed | 9 failed | 17 passed |

A login error, compiler error or timeout would not demonstrate that the checks detect a bad date. We required a mismatch in the resulting Task. [Reproduce the experiment](salesforce/LAB.md#reproduce-the-pressure-test) only in an authorized disposable environment. This demonstrates detection of one specific fault.

## 8. Read the verdict

The runner records the case, environment, runner and outcome. A sample finding from the two-day experiment looks like this.

```json
{ "claim": "opportunity-kickoff", "key": "lightning/won", "status": "fail" }
```

| Judge exit | Meaning | Next action |
| --- | --- | --- |
| 0 | All required observations passed | Report exactly what was covered |
| 1 | A business assertion failed | Diagnose the observed mismatch |
| 2 | Evidence is incomplete | Address missing, skipped, blocked or flaky cases |
| 3 | Input or setup is invalid | Fix the contract, identity or invocation |

For your own runner, see [the JSON format](ENGINE.md). The candidate digest identifies local bytes. The verdict says `local-unattested` because anyone who controls the input can fabricate observations. A pass never grants release authority.

## 9. Repair the implementation and preserve the lesson

A wrong date across three paths suggests a shared business rule. Inspect the handler first, repair the calculation, rerun the failing cases and then run the complete contract. Preserve the original expectations unless the business owner changes the requirement.

Keep a regression case that exposes the defect. To evaluate the coding agent separately, replay the task from the faulty revision and check whether the agent repairs the rule without changing expectations or claiming unrun tests. Automated repair budgets and a persistent evaluation service remain proposed.

## 10. Apply the same reasoning to AWS

Consider a consented storefront click. A browser can send the right event while a reporting dashboard still shows zero. Separate these claims.

| Stage | Evidence |
| --- | --- |
| Consent | Browser denies collection before consent and after revocation |
| Serialization | Captured SDK envelope contains the approved fields only |
| Submission | The test endpoint acknowledges each controlled batch |
| Ingestion | Copied logs contain the expected event identities and types |
| Reporting | Release-scoped queries return expected totals despite duplicate delivery |

A dry fixture can demonstrate the shape of the test. Only observations from a dedicated test environment can establish ingestion and reporting. These are adaptation instructions. The npm skill does not ship a general AWS runner.

## 11. Understand packaging and discovery

```mermaid
flowchart LR
    A[Reviewed repository] --> B[npm pack]
    B --> C[Install and smoke-test archive]
    C --> D[GitHub release]
    C --> E[Authenticated npm publication]
    D --> F[npx by archive URL]
    E --> G[npx by package name]
    F --> H[Project skill directory]
    G --> H
```

The [package manifest](package.json) declares the executable, preset files and discovery keywords. GitHub topics help readers find the repository. npm keywords apply to registry search after publication. The [0.1.0 archive](https://github.com/evan-hyer/agent-verification-harness/releases/tag/v0.1.0) contains the earlier standalone skill. Use version 0.2.0 for the Spec Kit integration.

For maintainers, GitHub release access and npm registry access are separate. [npm login](https://docs.npmjs.com/cli/v11/commands/npm-login/) authorizes the CLI. Verify the publisher with `npm whoami`, then [publish](https://docs.npmjs.com/cli/v11/commands/npm-publish/) the tested archive with public access. Check the registry version and install it in a fresh directory before advertising a short package-name command. Users installing the public archive do not need a publisher account.

## 12. Decide how much to adopt

| Capability | Available today | Remaining work |
| --- | --- | --- |
| Requirements engineering | Skill instructions, Spec Kit preset and design review prompt | Independently reconcile all requirements |
| Verification | Contract planner, local judge and Salesforce runners | Trusted collection and independent enforcement |
| Delivery | Published npm skill, starter template and offline CI | Protected merge and release policy |
| Continuous learning | Repeatable fault experiment | Automated replay corpus and reliability tracking |

Start with one costly mistake in your own workflow. Write down what a false success looks like. Then decide which observation would expose it before you ask an agent to implement the feature.
