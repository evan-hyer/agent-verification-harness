import { cli, scratchOnly } from './org.mjs';

const className = 'OpportunityKickoffTest';
const methods = [
  'assignsNewOwnerWhenOwnerAndStageChangeTogether',
  'deduplicatesPerOpportunityAndIgnoresUnrelatedTasks',
  'handlesTwoHundredWinsInOneBatch',
  'ignoresInsertAsWonAndNonQualifyingUpdates',
  'keepsOriginalCompletedTaskOnEditAndRewin'
];

// A completed failing suite is evidence. A partial report or wrong org is not.
export function apexResults(result, orgId) {
  const invalid = () => { throw Error('Invalid Apex test report'); };
  const {summary, tests} = result ?? {};
  if (!orgId || summary?.orgId !== orgId || !Array.isArray(tests) ||
      tests.length !== methods.length || summary.testsRan !== methods.length) invalid();
  const outcomes = new Map([['Pass','pass'], ['Fail','fail'], ['Skip','skipped']]);
  const byMethod = new Map();
  for (const test of tests) {
    const name = test?.MethodName;
    if (!methods.includes(name) || byMethod.has(name) || !outcomes.has(test.Outcome) ||
        test.ApexClass?.Name !== className || test.ApexClass.NamespacePrefix != null ||
        test.FullName !== className + '.' + name) invalid();
    byMethod.set(name, outcomes.get(test.Outcome));
  }
  const rows = methods.map(name => ({case:name, status:byMethod.get(name)}));
  const count = status => rows.filter(r => r.status === status).length;
  if (summary.passing !== count('pass') || summary.failing !== count('fail') ||
      summary.skipped !== count('skipped') ||
      summary.outcome !== (summary.failing ? 'Failed' : 'Passed')) invalid();
  return rows;
}

export function apex(alias) {
  try {
    if (typeof alias !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(alias)) throw Error();
    const auth = cli(['org','display','-o',alias]);
    scratchOnly(cli(['org','list']), auth, alias);
    const report = cli(['apex','run','test','--target-org',alias,'--class-names',className,
      '--synchronous','--result-format','json'], {allowTestFailure:true});
    return apexResults(report, auth.id);
  } catch {
    throw Error('Could not verify a complete Apex test run in the selected scratch org.');
  }
}
