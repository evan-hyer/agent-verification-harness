import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { gradeJudge, scenarios } from './cases.mjs';
import { revisions, run, suiteId } from './run.mjs';
import { compare, summary } from './score.mjs';

test('offline behavior against the previous iteration', () => {
  const path = 'artifacts/benchmark.json';
  mkdirSync('artifacts',{recursive:true});
  const header = {schema:1,node:process.version,suite:suiteId};
  // Don't leave a stale pass on disk after a setup failure or interrupted run.
  writeFileSync(path,JSON.stringify({...header,verdict:'error'}));
  const {base,candidate} = revisions(process.env.AVH_BENCH_BASE,process.env.AVH_BENCH_CANDIDATE);
  const identity = ({revision,hash,changed}) => ({revision,hash,changed});
  const report = {...header,base:identity(base),candidate:identity(candidate),
    ...compare(run(base),run(candidate))};
  const text = summary(report);
  console.log(text);
  writeFileSync(path,JSON.stringify(report,null,2)+'\n');
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,text);
  assert.equal(report.verdict,'pass','Inspect artifacts/benchmark.json for '+report.failures.join(', '));
});

test('one gain cannot buy a regression, or excuse an existing failure', () => {
  const ok = id => ({id,expected:'fail',actual:'fail'});
  const miss = id => ({...ok(id),accepted:true,actual:'pass'});
  const report = compare([miss('a'),ok('b'),miss('c')],[ok('a'),miss('b'),miss('c')]);
  assert.deepEqual(report.common,{base:1,candidate:1,total:3});
  assert.deepEqual(report.improved,['a']);
  assert.deepEqual(report.regressed,['b']);
  assert.deepEqual(report.failures,['b','c']);
  assert.equal(report.cases[1].candidate.outcome,'falsePass');
  assert.equal(report.verdict,'fail');
  assert.throws(() => compare([],[]));
  assert.throws(() => compare([ok('a')],[]));
  assert.throws(() => compare([ok('a'),ok('a')],[ok('a'),ok('a')]));
  assert.throws(() => compare([ok('a')],[ok('b')]));
});

test('unsupported behavior never earns a point, including coincidentally correct rejections', () => {
  const ok = {id:'a',actual:'invalid',expected:'invalid'};
  const old = {...ok,unsupported:true};
  const gain = compare([old],[ok]);
  assert.equal(gain.common.total,0);
  assert.deepEqual(gain.gained,['a']);
  assert.deepEqual(compare([ok],[old]).regressed,['a']);
  assert.equal(compare([old],[old]).verdict,'fail');
});

test('the grader rejects empty output, inconsistent exits, unsafe trust and false blocks', () => {
  const input = scenarios()[0];
  const report = {...input.identity,verdict:'pass',findings:[],trust:'local-unattested',authorizesRelease:false};
  const judge = (patch,status=0) => gradeJudge(input,{status,stdout:JSON.stringify({...report,...patch})});
  assert.equal(judge({}),'pass');
  assert.throws(() => gradeJudge(input,{status:0,stdout:''}));
  assert.notEqual(judge({},1),'pass');
  assert.notEqual(judge({authorizesRelease:true}),'pass');
  assert.notEqual(judge({candidate:'unrelated'}),'pass');
  const blocked = {...input,actual:'invalid',accepted:false};
  assert.equal(compare([blocked],[blocked]).cases[0].candidate.outcome,'falseBlock');
});
