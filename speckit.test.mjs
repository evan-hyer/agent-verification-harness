import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { applyRender } from './bin/speckit.mjs';

const cli = fileURLToPath(new URL('./bin/agent-verification-harness.mjs',import.meta.url));
const file = name => readFileSync(new URL(name,import.meta.url),'utf8');
const id = 'agent-verification-harness';

function project(t) {
  const root = mkdtempSync(join(tmpdir(),'avh project '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const at = path => join(root,path);
  mkdirSync(at('.specify'));
  const save = (name,obj) => writeFileSync(at('.specify/'+name+'.json'),JSON.stringify(obj));
  const options = {speckit_version:'1.5.1',integration:'codex',ai_skills:true,script:'ps'};
  const integration = {version:'1.5.1',installed_integrations:['codex'],integration:'codex',
    default_integration:'codex',integration_settings:{codex:{script:'ps'}}};
  save('init-options',options);
  save('integration',integration);
  const run = (...flags) => spawnSync(process.execPath,[cli,'install',...flags],{
    cwd:root, encoding:'utf8', env:{PATH:'',SystemRoot:process.env.SystemRoot,TEMP:tmpdir(),TMP:tmpdir()}
  });
  return {root,at,save,options,integration,run};
}

test('missing CLI leaves the standalone skill usable without editing Spec Kit', t=>{
  const {at,run} = project(t);
  const result = run();
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stderr,/Spec Kit preset skipped: .*1\.5\.1.*PATH/);
  assert.ok(existsSync(at('.agents/skills/'+id+'/scripts/verify.mjs')));
  assert.ok(!existsSync(at('.specify/presets')));
  assert.doesNotMatch(run('--claude').stderr,/Spec Kit preset/);
});

test('unknown versions, mixed integrations and local overrides leave the project untouched', t=>{
  const {at,run,save,options,integration} = project(t);
  save('init-options',{...options,speckit_version:'1.5.2'});
  assert.match(run().stderr,/Supported Spec Kit versions/);
  save('init-options',options);
  save('integration',{...integration,installed_integrations:['codex','claude']});
  assert.match(run().stderr,/single matching Codex/);
  save('integration',integration);
  mkdirSync(at('.specify/templates/overrides'),{recursive:true});
  assert.match(run().stderr,/existing Spec Kit customization/);
  assert.ok(!existsSync(at('.specify/presets')));
});

test('ambiguous version metadata and existing presets never trigger compilation',t=>{
  const {at,run,save,options} = project(t);
  writeFileSync(at('.specify/init-options.json'),'{"speckit_version":"1.1.3","speckit_version":"1.5.1"}');
  assert.match(run().stderr,/Duplicate JSON field/);
  save('init-options',options);
  mkdirSync(at('.specify/presets/team'),{recursive:true});
  assert.match(run().stderr,/Existing preset state/);
  assert.ok(!existsSync(at('.specify/presets/.registry')));
});

test('linked preset state is refused',t=>{
  const {at,run} = project(t);
  mkdirSync(at('external'));
  symlinkSync(at('external'),at('.specify/presets'),process.platform==='win32'?'junction':'dir');
  assert.match(run().stderr,/Linked or invalid directory/);
  assert.ok(!existsSync(at('external/.registry')));
});

test('a late write failure restores earlier skills and leaves no partial preset', t=>{
  const {root,at} = project(t);
  const before = Buffer.from('upstream');
  writeFileSync(at('first'),before);
  const baseline = new Map([['first',before]]);
  const files = new Map([['first',Buffer.from('composed')],['missing/subdir/file',before]]);
  assert.throws(()=>applyRender(root,{baseline,files}), /ENOENT/);
  assert.deepEqual(readFileSync(at('first')),before);
  assert.ok(!existsSync(at('.specify/presets')));
});

test('the preset contributes only existing commands and carries examples into the implementation',()=>{
  const manifest = file('./speckit/preset.yml');
  const stages = ['specify','clarify','plan','tasks','analyze','implement','converge'];
  assert.equal(manifest.match(/strategy: "prepend"/g).length,stages.length);
  assert.equal(manifest.match(/type: "command"/g).length,stages.length);
  assert.ok(manifest.includes('version: "'+JSON.parse(file('./package.json')).version+'"'));
  for (const stage of stages) {
    const name = 'speckit.'+stage;
    assert.ok(manifest.includes('name: "'+name+'"'));
    const body = file('./speckit/commands/'+name+'.md');
    assert.ok(body.includes('<!-- '+id+':'+stage+' -->'));
    assert.doesNotMatch(body,/speckit\.verify|EXECUTE_COMMAND|\{CORE_TEMPLATE\}/);
  }
  assert.match(file('./speckit/commands/speckit.specify.md'),/Automated acceptance tests required/);
  assert.match(file('./speckit/commands/speckit.tasks.md'),/source path, case names/);
  assert.match(file('./speckit/commands/speckit.implement.md'),/even if analysis was skipped/);
});
