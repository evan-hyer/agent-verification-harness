<!-- agent-verification-harness:tasks -->
## Acceptance examples

For each story requesting automated acceptance tests, create or reuse concrete verification tasks before the dependent implementation work. Include the authoritative source path, case names, relevant runner or test files, required environment and how to observe the expected outcome. For a new example include a direct reader or a project-native test, as appropriate. Order baseline or failing regression, implementation, rerun and cleanup. Separate manual or unavailable environment work so local success cannot complete it.

Check every required case has a task or a documented, scoped gap before returning. Preserve the normal task format, ordering and story labels. Reuse shared checks by reference. Do not duplicate rule values or create a separate checklist.

Carry open contract findings into existing tasks using their exact case IDs. A missing mapping needs a verification task.
