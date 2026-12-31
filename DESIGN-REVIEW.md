# Design review before implementation

Use this prompt after an initial feature draft and before choosing the implementation. Revisit only changed claims when the plan or scope changes.

> Read the feature, existing examples, applicable policy and affected consumers. Before choosing an implementation, describe the smallest observation that would convince a skeptical user each important outcome occurred. Name a plausible broken implementation that could still produce that observation. Improve the observation until it distinguishes the two, or state what remains unknowable.
>
> For each consequential claim, identify its source, initial state, actor, action, expected durable outcome, forbidden side effect, observation point and environment. Include a valid alternative implementation the check must allow. Reuse existing case IDs and link to their expectations. Do not compute expected results using the implementation under test.
>
> Separate settled requirements from proposed assumptions. Ask only questions whose answers change behavior, authority or the cost of obtaining necessary evidence. If a claim is subjective, give examples at the pass boundary and identify who can decide. If an environment is unavailable, record the blocker and the strongest narrower claim you can support.
>
> Return a compact verification plan, one counterexample per high-risk claim and the remaining decisions. Do not edit implementation, silently change expected behavior or mark any claim verified during this step.

## What the exercise should change

| Starting claim | False confidence | Stronger design decision |
| --- | --- | --- |
| Retrying a purchase works | The second response repeats the first ID even though a second entry was created | Give the verifier an independent read of committed entries keyed by tenant and source reference |
| A denied user sees nothing | The UI hides a button but the API still returns the record | Test the API as the denied identity and inspect the response and side effects |
| A quote ignores stale responses | A second submission masks a broken input reset | Edit without resubmitting, then resolve and reject the older request in separate cases |
| An offline trade is preserved | The screen looks correct until restart | Reopen the saved state independently and check inventory and postcard count |

A high-value result of this step is a change in the product design. For example, if an unknown outcome cannot be reconciled, the plan might need a stable operation identifier or a read-only status query. Ask whether that behavior is desired before adding any public interface. Avoid shipping debug endpoints just to make tests easier.

## When to skip the exercise

For a spelling correction, run the existing document checks. For a behavior-preserving refactor, use baseline parity and existing regression cases. Escalate to a focused design review when the change introduces a new decision, irreversible effect, external boundary, subjective outcome, concurrency risk or costly environment. A missing hook should never prevent an author from invoking this review directly.

## How to tell whether it is worth keeping

Replay matched tasks under four conditions. Use the current workflow, prompt alone, deterministic coverage check alone, then both together. Keep model, budget, starting revisions and hidden outcome tests fixed. Track false completion, missed obligations, unnecessary questions, extra time and cost per accepted change. Include a low-risk documentation task to detect needless process. Keep the prompt only where it changes a decision or catches defects the cheaper check misses.
