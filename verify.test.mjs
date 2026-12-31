import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plan, judge } from './verify.mjs';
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
