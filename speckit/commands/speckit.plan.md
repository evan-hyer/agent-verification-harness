<!-- agent-verification-harness:plan -->
## Acceptance examples

While designing the change, open the named examples for the selected feature. Keep a compact mapping in the existing plan from affected story and source path plus case name to entry point, independent observation, runner and required environment. Identify a plausible faulty implementation that a weaker check would accept and how this observation catches it. Reuse project tests. A new table needs a reader that validates and executes its rows, not copied test constants. Keep stateful flows, UI actions and platform-specific checks in the appropriate runner.

Surface unresolved business expectations, missing observers or permission needs before relying on them. Carry any proposed changes to external cases forward for review. For unchanged behavior reference existing regression coverage. Do not implement code, run live checks or claim verification during planning.

Run the read-only plan check from the installed agent-verification-harness skill on the selected examples contract when available. Report mapping gaps. Do not create a second copy of examples.
