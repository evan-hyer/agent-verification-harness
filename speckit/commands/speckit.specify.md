<!-- agent-verification-harness:specify -->
## Acceptance examples

When filling **User Scenarios & Testing**, give each changed business rule a small set of named acceptance examples in the story. First look for existing authoritative tables, fixtures or scenarios. Link their exact path and case names instead of copying values. For new cases, use independent rows with starting state, action, expected observable result and forbidden effect, or a named sequence when identity or order matters. Include a boundary or negative case that a plausible broken implementation would miss. Keep business expectations independent of production code.

For testable behavior explicitly write “Automated acceptance tests required for …” with the relevant case names in the feature specification. Identify manual observations separately. Show the changed examples or a short diff for review in the normal response. Separate proposals from settled decisions. Use the normal clarification process only for consequential unknowns. Preserve reviewed examples for refactors. Skip extra artifacts and test requirements for unrelated prose edits.

Link any existing structured contract. Keep proposed outcomes separate from approvals. Where the contract uses examples, expected: null records an unresolved decision.
