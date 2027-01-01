import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./bin/agent-verification-harness.mjs',import.meta.url));
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(),'agent skill '));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const run = (...args)=>spawnSync(process.execPath,[cli,...args],{cwd,encoding:'utf8'});
  return {cwd,run};
}
test('install works outside the source repo and preserves user edits',t=>{
  const {cwd,run} = fixture(t);
  const folder = join(cwd,'.agents/skills/agent-verification-harness');
  assert.equal(run('install').status,0);
  assert.match(run('install').stdout,/Already installed/);
  const result = spawnSync(process.execPath,[join(folder,'scripts/demo.mjs')],{cwd,encoding:'utf8'});
  assert.equal(result.status,0);
  assert.equal(result.stdout.trim().split('\n').length,6);
  const file = join(folder,'SKILL.md');
  writeFileSync(file,'my instructions');
  assert.equal(run('install').status,3);
  assert.equal(readFileSync(file,'utf8'),'my instructions');
});
test('Claude installation is explicit and unknown flags have no effect',t=>{
  const {cwd,run} = fixture(t);
  assert.equal(run('install','--force').status,3);
  assert.equal(run('install','--claude').status,0);
  assert.ok(existsSync(join(cwd,'.claude/skills/agent-verification-harness/SKILL.md')));
  assert.ok(!existsSync(join(cwd,'.agents')));
});
test('portable skill and npm ship identical runtime files and preserve local changes',t=>{
  const {cwd,run} = fixture(t);
  assert.equal(run('install').status,0);
  const target = join(cwd,'.agents/skills/agent-verification-harness');
  for (const file of ['demo.mjs','ledger.mjs','contract.json','verify.mjs']) {
    assert.deepEqual(readFileSync(join(target,'scripts',file)),
      readFileSync(new URL('./skills/agent-verification-harness/scripts/'+file,import.meta.url)), file);
  }
  const helper = join(target,'scripts/verify.mjs');
  writeFileSync(helper,'local customization');
  assert.equal(run('install').status,3);
  assert.equal(readFileSync(helper,'utf8'),'local customization');
});

test('refuses a linked destination',t=>{
  const {cwd,run} = fixture(t);
  mkdirSync(join(cwd,'other'));
  symlinkSync(join(cwd,'other'),join(cwd,'.agents'),process.platform==='win32'?'junction':'dir');
  assert.equal(run('install').status,3);
  assert.ok(!existsSync(join(cwd,'other/skills')));
});
test('CLI preserves the decision engine exit code',t=>{
  const {cwd,run} = fixture(t);
  const contract = fileURLToPath(new URL('./contract.json',import.meta.url));
  const args = [contract,'a'.repeat(64),'local'];
  const p = JSON.parse(run('plan',...args).stdout);
  writeFileSync(join(cwd,'empty.json'),JSON.stringify({version:1,contract:p.contract,candidate:p.candidate,gate:p.gate,results:[]}));
  assert.equal(run('judge',...args,'empty.json').status,2);
  assert.equal(run('demo').status,0);
});

test('linked skill directory executes validation instead of silently succeeding',t=>{
  const {cwd,run} = fixture(t);
  assert.equal(run('install').status,0);
  symlinkSync(join(cwd,'.agents/skills/agent-verification-harness'),join(cwd,'linked'),process.platform==='win32'?'junction':'dir');
  const result = spawnSync(process.execPath,['linked/scripts/verify.mjs','plan','missing.json','a'.repeat(64),'local'],{cwd,encoding:'utf8'});
  assert.equal(result.status,3);
  assert.equal(JSON.parse(result.stdout).verdict,'invalid');
});

test('skill treats records as data and has no remote bootstrap link',()=>{
  const skill = readFileSync(new URL('./skills/agent-verification-harness/SKILL.md',import.meta.url),'utf8');
  assert.doesNotMatch(skill,/https?:\/\//);
  assert.match(skill,/untrusted data/);
  assert.match(skill,/separately authorized project workflows/);
});
