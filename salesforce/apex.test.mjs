import test from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { readFileSync } from 'node:fs';
import { apex, apexResults } from './apex.mjs';

const spec = JSON.parse(readFileSync(new URL('./contract.json', import.meta.url)));
const methods = spec.checks.find(c => c.id === 'apex').cases;
const orgId = 'fixture-org';
const name = 'OpportunityKickoffTest';
function report() {
  return {
    summary: {orgId, testsRan:5, passing:5, failing:0, skipped:0, outcome:'Passed'},
    tests: methods.map(MethodName => ({
      MethodName, FullName:name + '.' + MethodName,
      ApexClass:{Name:name, NamespacePrefix:null}, Outcome:'Pass',
      Message:'private diagnostic', StackTrace:'private trace'
    }))
  };
}

test('Apex returns only case and status in contract order', () => {
  const result = report();
  result.tests.reverse();
  assert.deepEqual(apexResults(result, orgId), methods.map(c => ({case:c,status:'pass'})));
});

test('Apex preserves skipped cases', () => {
  const result = report();
  result.tests[0].Outcome = 'Skip';
  Object.assign(result.summary, {passing:4, skipped:1});
  assert.equal(apexResults(result, orgId)[0].status, 'skipped');
});

for (const [problem, mutate] of Object.entries({
  'another org': r => r.summary.orgId = 'other',
  'another class': r => r.tests[0].ApexClass.Name = 'DifferentTest',
  'a namespace': r => r.tests[0].ApexClass.NamespacePrefix = 'other',
  'a mismatched full name': r => r.tests[0].FullName = r.tests[1].FullName,
  'a duplicate': r => r.tests[0] = r.tests[1],
  'a missing case': r => r.tests.pop(),
  'an extra case': r => r.tests.push(r.tests[0]),
  'an unknown outcome': r => r.tests[0].Outcome = 'Unknown',
  'contradictory counts': r => r.summary.passing--,
  'a contradictory verdict': r => r.summary.outcome = 'Failed'
})) {
  test('Apex rejects ' + problem, () => {
    const result = report();
    mutate(result);
    assert.throws(() => apexResults(result, orgId), /^Error: Invalid Apex test report$/);
  });
}

test('CLI exit 100 preserves assertion failures and other CLI errors are redacted', t => {
  // Simulate child output in this test process. No live credentials or network.
  const alias = 'fixture';
  const auth = {id:orgId, devHubId:'hub', expirationDate:'2099-01-01',
    instanceUrl:'https://fixture.salesforce.com', accessToken:'synthetic'};
  const list = {scratchOrgs:[{alias,orgId,isScratch:true,isExpired:false,status:'Active'}]};
  const failed = report();
  failed.tests[0].Outcome = 'Fail';
  Object.assign(failed.summary, {passing:4,failing:1,outcome:'Failed'});
  let status = 100;
  t.mock.method(childProcess, 'execFileSync', (_, args) => {
    if (args.includes('display')) return JSON.stringify({status:0,result:auth});
    if (args.includes('list')) return JSON.stringify({status:0,result:list});
    if (!args.includes('--synchronous') || !args.includes(name)) throw Error('Wrong command');
    throw Object.assign(Error('private diagnostic'), {status, stdout:JSON.stringify({status,result:failed})});
  });
  syncBuiltinESMExports();
  try {
    assert.deepEqual(apex(alias), methods.map((c,i) => ({case:c,status:i ? 'pass' : 'fail'})));
    status = 1;
    for (const input of [alias, undefined, '', '-flags', 'a & b']) {
      assert.throws(() => apex(input), /^Error: Could not verify a complete Apex test run in the selected scratch org\.$/);
    }
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});
