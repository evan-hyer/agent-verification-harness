import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plan, judge } from './verify.mjs';
import { ledger } from './ledger.mjs';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
const bytes = readFileSync(new URL('./contract.json', import.meta.url));
const candidate = 'a'.repeat(64);
const p = plan(bytes, candidate, 'merge');
function fixture() {
  return { version:1, candidate, contract:p.contract, gate:p.gate,
    results:p.checks.flatMap(c => c.cases.map(name => ({
      check:c.id, case:name, environment:c.environment, runner:c.runner, status:'pass'
    }))) };
}
test('cumulative requirements', () => {
  assert.deepEqual(['local','merge','release'].map(g => plan(bytes,candidate,g).checks.length),[1,3,4]);
});
test('complete local input never authorizes release', () => {
  const out = judge(p,fixture());
  assert.equal(out.verdict,'pass');
  assert.equal(out.authorizesRelease,false);
});
for (const status of ['blocked','skipped','flaky','error','fail']) {
  test(status, () => {
    const e = fixture();
    e.results[0].status = status;
    e.results.pop();
    const out = judge(p,e);
    assert.equal(out.verdict,status === 'fail' ? 'fail' : 'incomplete');
    assert.equal(out.findings.length,2);
  });
}
test('zero discoveries', () => assert.equal(judge(p,{...fixture(),results:[]}).verdict,'incomplete'));
for (const key of ['contract','candidate','gate']) {
  test('reject mismatch '+key, () => assert.throws(() => judge(p,{...fixture(),[key]:'other'}),/Mismatched/));
}
for (const key of ['case','check','environment','runner','status']) {
  test('reject unexpected '+key, () => {
    const e = fixture();
    e.results[0][key] = 'other';
    assert.throws(() => judge(p,e));
  });
}
test('reject contradictory duplicate', () => {
  const e = fixture();
  e.results.push({...e.results[0],status:'fail'});
  assert.throws(() => judge(p,e),/Duplicate/);
});
test('no empty gates', () => assert.throws(() => plan('{"version":1,"checks":[]}',candidate,'merge')));
test('no duplicate case IDs', () => {
  const spec = JSON.parse(bytes);
  spec.checks[0].cases.push('lost-reply');
  assert.throws(() => plan(JSON.stringify(spec),candidate,'merge'));
});
test('a missing cross-feature requirement blocks planning even when all listed checks pass', () => {
  const spec = JSON.parse(bytes);
  spec.obligations.push({claim:'tenant-isolation',from:'merge',environment:'isolated-db'});
  assert.throws(() => plan(JSON.stringify(spec),candidate,'merge'),/Unmapped obligation tenant-isolation/);
});
test('one local check does not cover a second required environment', () => {
  const spec = JSON.parse(bytes);
  spec.checks = spec.checks.filter(c => c.id !== 'api');
  assert.throws(() => plan(JSON.stringify(spec),candidate,'merge'),/Unmapped obligation retry-once/);
});
import { readJson } from './verify.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
test('reject empty caller-supplied plan and prevent mutation', () => {
  assert.throws(() => judge({...p,checks:[]},{...fixture(),results:[]}),/validated/);
  assert.throws(() => p.checks[0].cases.pop(), TypeError);
});
test('reject duplicate JSON keys even if escaped', () => {
  assert.throws(() => readJson('{"status":"fail","sta\\u0074us":"pass"}'),/Duplicate/);
  assert.deepEqual(readJson('[{"a":"}"},{"a":"{"}]'),[{a:'}'},{a:'{'}]);
});
test('reject digest coercion', () => assert.throws(() => plan(bytes,[candidate],'merge'),/SHA/));
test('reject unrecognized failure fields', () => {
  const e = fixture();
  e.results[0].exitCode = 1;
  assert.throws(() => judge(p,e), /Unexpected fields/);
});
test('CLI propagates all four verdicts', () => {
  const dir = mkdtempSync(join(tmpdir(),'verify-cli-'));
  const file = join(dir,'result.json');
  try {
    for (const [status,code] of [['pass',0],['fail',1],['blocked',2],['unknown',3]]) {
      const e = fixture();
      e.results[0].status = status;
      writeFileSync(file,JSON.stringify(e));
      const proc = spawnSync(process.execPath,['verify.mjs','judge','contract.json',candidate,'merge',file],
        {cwd:new URL('.',import.meta.url),encoding:'utf8'});
      assert.equal(proc.status,code,proc.stderr);
      assert.equal(JSON.parse(proc.stdout).verdict,['pass','fail','incomplete','invalid'][code]);
    }
  } finally { unlinkSync(file); rmdirSync(dir); }
});

const approved = readFileSync(new URL('./examples/ledger.json',import.meta.url));
function edited(edit) {
  const spec = readJson(approved);
  edit(spec);
  return JSON.stringify(spec);
}
function runLedger(contract, broken) {
  const source = readFileSync(new URL('./ledger.mjs',import.meta.url));
  const revision = createHash('sha256').update(source).update(String(broken)).digest('hex');
  const p = plan(contract, revision, 'local');
  const results = p.checks.flatMap(check => check.cases.map(name => {
    const {input,expected} = p.examples.find(e => e.id === name && e.checks.includes(check.id));
    const db = ledger(broken);
    db.write(input.reference, input.first); // Simulate losing the first reply.
    const reply = db.write(input.reference, input.retry);
    const actual = {reply, entries:db.entries};
    return {check:check.id, case:name, runner:check.runner, environment:check.environment,
      status:isDeepStrictEqual(actual, expected) ? 'pass' : 'fail'};
  }));
  const evidence = {version:1, contract:p.contract, candidate:revision, gate:'local', results};
  return {results, report:judge(p, evidence)};
}

test('ledger experiment: all discovered checks pass while the omitted retry duplicates a charge', () => {
  const omitted = edited(s => s.checks[0].cases.pop());
  const legacy = JSON.parse(omitted);
  delete legacy.examples;
  const {results,report} = runLedger(omitted, true);
  const oldPlan = plan(JSON.stringify(legacy), report.candidate, 'local');
  assert.deepEqual(results.map(r => [r.case,r.status]), [['conflicting-total','pass']]);
  assert.equal(judge(oldPlan, {version:1, candidate:report.candidate, contract:oldPlan.contract, gate:'local', results}).verdict, 'pass');
  assert.equal(report.verdict,'incomplete');
  assert.deepEqual(report.findings,[{claim:'retry-once',key:'store/lost-reply',status:'missing-case'}]);
  const restored = runLedger(approved, true);
  assert.equal(restored.report.verdict,'fail');
  assert.deepEqual(restored.report.findings,[{claim:'retry-once',key:'store/lost-reply',status:'fail'}]);
  const fixed = runLedger(approved, false);
  assert.equal(fixed.results.length,2);
  assert.equal(fixed.report.verdict,'pass');
});

for (const [label,edit] of [
  ['duplicate example',s => s.examples.push(s.examples[0])],
  ['duplicate check mapping',s => s.examples[0].checks.push('store')],
  ['undeclared claim',s => s.examples[0].claim = 'other'],
  ['unexpected field',s => s.examples[0].expect = true],
  ['missing expectation',s => delete s.examples[0].expected],
  ['empty expectation',s => s.examples[0].expected = {}],
  ['malformed input',s => s.examples[0].input = []],
  ['malformed inventory',s => s.examples = null],
  ['wrong claim mapping',s => {
    s.obligations.push({...s.obligations[0],claim:'different'});
    s.checks.push({...s.checks[0],claim:'different',id:'other'});
    s.examples[0].checks.push('other');
  }]
]) test('reject '+label, () => assert.throws(() => plan(edited(edit), candidate, 'local')));

for (const [label,status,edit] of [
  ['unresolved outcome','unresolved',s => s.examples[0].expected = null],
  ['empty checks','missing-check',s => s.examples[0].checks = []],
  ['unknown check','missing-check',s => s.examples[0].checks.push('absent')],
  ['missing mapping','missing-example',s => s.examples.pop()],
  ['empty inventory','missing-example',s => s.examples = []]
]) test('surface planning gap for '+label, () => {
  const p = plan(edited(edit), candidate, 'local');
  assert.equal(p.verdict,'incomplete');
  assert.ok(p.findings.some(f => f.status === status));
  assert.ok(Object.isFrozen(p.findings[0]));
});

test('one example can require multiple runners without demanding merge evidence locally', () => {
  const contract = edited(s => {
    s.obligations.push({claim:'retry-once',from:'merge',environment:'database'});
    s.checks.push({...s.checks[0],from:'merge',environment:'database',id:'api',runner:'api-v1'});
    for (const e of s.examples) e.checks.push('api');
  });
  assert.equal(runLedger(contract,false).report.verdict,'pass');
  const spec = JSON.parse(contract);
  spec.examples.reverse();
  for (const e of spec.examples) e.checks.reverse();
  assert.equal(plan(JSON.stringify(spec),candidate,'merge',contract).findings,undefined);
  spec.checks[1].cases.pop();
  assert.equal(plan(JSON.stringify(spec),candidate,'local').findings[0].key,'api/lost-reply');
});

for (const [label,edit] of [
  ['changed expectation',s => s.examples[0].expected.reply = 'accepted'],
  ['changed input',s => s.examples[0].input.first++],
  ['changed runner',s => s.checks[0].runner = 'fake'],
  ['deleted case and example',s => { s.examples.pop(); s.checks[0].cases.pop(); }],
  ['deleted examples section',s => delete s.examples]
]) test('approved baseline detects '+label+' despite all reported checks passing', () => {
  const p = plan(edited(edit),candidate,'local',approved);
  const results = p.checks[0].cases.map(name => ({check:'store',case:name,environment:'memory',runner:p.checks[0].runner,status:'pass'}));
  const report = judge(p,{version:1, candidate, contract:p.contract, gate:'local', results});
  assert.equal(report.verdict,'incomplete');
  assert.ok(report.findings.some(f => f.status === 'approval-required'));
  assert.equal(report.approvedContract,plan(approved,candidate,'local').contract);
});

test('approved baseline permits additions, rejects incomplete or example-free baselines', () => {
  const subset = edited(s => { s.examples.pop(); s.checks[0].cases.pop(); });
  assert.equal(plan(approved,candidate,'local',subset).findings,undefined);
  for (const baseline of [bytes, edited(s => s.examples.pop())]) {
    assert.throws(() => plan(approved,candidate,'local',baseline),/complete approved examples/);
  }
});

test('existing plan CLI honors an independent baseline and fails closed if unavailable', () => {
  const cli = path => spawnSync(process.execPath,['verify.mjs','plan','contract.json',candidate,'local'],
    {cwd:new URL('.',import.meta.url),encoding:'utf8',env:{...process.env, AVH_APPROVED_CONTRACT:path}});
  const incomplete = cli('examples/ledger.json');
  assert.equal(incomplete.status,2);
  assert.equal(JSON.parse(incomplete.stdout).findings[0].status,'approval-required');
  assert.equal(cli('missing-contract.json').status,3);
});
