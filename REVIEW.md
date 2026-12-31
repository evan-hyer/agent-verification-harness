# Independent review and response

A GPT-6.3 Astra reviewer at high reasoning effort established criteria before seeing the draft, inspected the architecture and ran the local demonstration. Its conclusion was that the design is promising and the demo is useful locally, with insufficient assurance for protected merges. That remains the correct status after the changes below.

| Finding | Response | Remaining limitation |
| --- | --- | --- |
| All planned checks can pass while a requirement is missing | Added an obligation inventory and rejected missing claim, gate and environment mappings before selecting cases | The demo inventory lives in the same file as checks. Production needs a protected baseline and independent reconciliation with the proposed spec |
| One ledger entry cannot prove one charge | Scoped the pilot to recorded purchases and described separate settlement evidence | No payment provider is tested |
| A caller could pass an empty plan, a coerced digest, duplicate JSON status keys or contradictory extra fields | Froze and registered validated plans, required string digests, checked duplicate keys and rejected unknown fields | Unauthenticated observations remain forgeable. No security certification or production parser audit |
| CI might silently skip required work | Added reporting identity, exact candidate and merge queue requirements | No CI or branch protection was installed |
| The feature pointer can select unrelated work | Added explicit-directory preflight and distinguished drafts from implementation inputs | Presence of files cannot establish requirement quality or product correctness |

The reviewer reran the 26-test suite after the reducer changes. The six demo outcomes matched predictions. The review did not establish that a real CI system, Salesforce org, device lab or payment provider meets these requirements.

## Open decisions before production

1. Who owns protected cross-project policies and who can approve a narrower obligation?
2. Which independent observer can inspect committed state without giving the coding agent that authority?
3. Which events invalidate each evidence class, and who owns cleanup after an interrupted run?
4. What is the acceptable verification cost and delay for each repository? Measure current runs before setting thresholds.
