import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { digest, gradeJudge, scenarios } from './cases.mjs';
import { observerCases } from './observer.mjs';

const git = (...args) => execFileSync('git',args,{windowsHide:true,timeout:10000});
const resolve = ref => git('rev-parse','--verify','--end-of-options',ref+'^{commit}').toString().trim();
const skill = 'skills/agent-verification-harness';
const runtime = ['verify.mjs','demo.mjs','ledger.mjs','contract.json','salesforce/checks.mjs',
  'bin/agent-verification-harness.mjs','bin/speckit.mjs',skill+'/SKILL.md',skill+'/agents/openai.yaml'];

export const suiteId = digest(['cases.mjs','observer.mjs','run.mjs','score.mjs','gate.test.mjs',
  '../contract.json','../examples/ledger.json'].map(f => digest(readFileSync(new URL(f,import.meta.url)))).join(''));

// Snapshot only the dependency-free runtime. Never switch branches, check out
// links, install old dependencies, or source tests from either revision.
function snapshot(ref) {
  const revision = ref ? resolve(ref) : resolve('HEAD');
  // 0.1.0 predates the optional Spec Kit integration.
  const files = runtime.filter(path => path !== 'bin/speckit.mjs' || !ref ||
    git('ls-tree',revision,'--',path).length).map(path =>
      [path,ref ? git('cat-file','blob',revision+':'+path) : readFileSync(path)]);
  const hash = digest(JSON.stringify(files.map(([path,bytes]) => [path,digest(bytes)])));
  return {revision,hash,files};
}

export function revisions(baseRef, candidateRef) {
  const candidate = snapshot(candidateRef);
  const head = candidateRef ? candidate : snapshot('HEAD');
  const changed = head.hash !== candidate.hash;
  if (!baseRef) {
    const tags = git('tag','--list').toString().split('\n').filter(t => /^v\d+\.\d+\.\d+$/.test(t));
    if (!changed && !tags.length) throw Error('Fetch release tags or set AVH_BENCH_BASE');
    baseRef = changed ? 'HEAD' : 'refs/tags/'+git('describe','--first-parent','--tags','--abbrev=0',
      ...tags.flatMap(t => ['--match',t]),head.revision+'^').toString().trim();
  }
  return {base:snapshot(baseRef),candidate:{...candidate,changed}};
}

function execute(cwd, args, env={}) {
  const result = spawnSync(process.execPath,args,{cwd,encoding:'utf8',timeout:10000,windowsHide:true,
    maxBuffer:256*1024, env:{SystemRoot:process.env.SystemRoot, HOME:cwd, USERPROFILE:cwd, TEMP:cwd, TMP:cwd,...env}});
  if (result.error || result.status === null) throw result.error ?? Error('Child terminated by '+result.signal);
  return result;
}

function installCases(dir) {
  const cli = join(dir,'bin/agent-verification-harness.mjs');
  const run = () => execute(dir,[cli,'install']);
  const folder = join(dir,'.agents',skill);
  const verifier = join(folder,'scripts/verify.mjs');
  const rows = [];
  function check(id,expected,ok,proc) {
    rows.push({group:'install',id,expected,actual:ok ? expected : 'unexpected exit or files ('+proc.status+')',
      accepted:proc.status === 0});
  }
  const fresh = run();
  check('fresh-install','pass',fresh.status === 0 && readFileSync(verifier).equals(readFileSync(join(dir,'verify.mjs'))),fresh);
  const reinstall = run();
  check('reinstall','pass',reinstall.status === 0,reinstall);
  symlinkSync(folder,join(dir,'linked'),process.platform === 'win32' ? 'junction' : 'dir');
  const probe = execute(dir,['linked/scripts/verify.mjs','plan','missing.json','a'.repeat(64),'local']);
  check('linked-invalid-plan','invalid',probe.status === 3 && JSON.parse(probe.stdout).verdict === 'invalid',probe);
  writeFileSync(verifier,'keep my edits');
  const refusal = run();
  check('preserve-edits','refused',refusal.status === 3 && readFileSync(verifier,'utf8') === 'keep my edits',refusal);
  return rows;
}

export function run({files}) {
  const dir = mkdtempSync(join(tmpdir(),'avh-bench-'));
  try {
    for (const [path,bytes] of files) {
      mkdirSync(dirname(join(dir,path)),{recursive:true});
      writeFileSync(join(dir,path),bytes);
    }
    // The exact pre-examples verifier shipped in 0.1.0 and 0.2.0. Never infer lack
    // of support from a failing test, a version string, or a generic error.
    const legacy = digest(readFileSync(join(dir,'verify.mjs'))) ===
      '1b4ad4eaadb3169c72968b5507239f2e9340dae33c842e0fa1b4606192c8968a';
    const rows = scenarios().map(input => {
      const {id,group,expected,identity,bytes,evidence,approval} = input;
      writeFileSync(join(dir,'input.json'),bytes);
      writeFileSync(join(dir,'results.json'),evidence);
      if (approval) writeFileSync(join(dir,'approved.json'),approval);
      const env = approval === undefined ? {} : {AVH_APPROVED_CONTRACT:approval ? 'approved.json' : 'absent.json'};
      const proc = execute(dir,['verify.mjs','judge','input.json',identity.candidate,identity.gate,'results.json'],env);
      const actual = gradeJudge(input,proc);
      return {id,group,expected,actual,unsupported:legacy && group === 'review',
        accepted:proc.status === 0 || JSON.parse(proc.stdout).verdict === 'pass'};
    });
    const observer = fileURLToPath(new URL('./observer.mjs',import.meta.url));
    const proc = execute(dir,[observer]);
    const observed = JSON.parse(proc.stdout);
    if (proc.status || !Array.isArray(observed) || observed.length !== observerCases.length ||
        observed.some(value => typeof value !== 'string')) throw Error('Incomplete observer run');
    for (const [i,item] of observerCases.entries()) {
      rows.push({...item,group:'observer',actual:observed[i],accepted:observed[i] === 'pass'});
    }
    return rows.concat(installCases(dir));
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
}
