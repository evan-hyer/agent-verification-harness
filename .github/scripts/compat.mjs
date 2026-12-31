// Run from a temporary directory containing an installed npm tarball.
// Use real upstream renderers. Do not rely on copies of generated skills in git.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const [version, script] = process.argv.slice(2);
const id = 'agent-verification-harness';
const pkg = resolve('node_modules', '@evan-hyer', id);
const cli = join(pkg, 'bin', id + '.mjs');
const stages = ['specify', 'clarify', 'plan', 'tasks', 'analyze', 'implement', 'converge'];
const dir = mkdtempSync(resolve('case with spaces '));
function run(file, ...args) {
  const result = spawnSync(file, args, {
    cwd: dir, encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' }, timeout: 120000
  });
  if (result.error) throw result.error;
  const output = result.stdout + result.stderr;
  assert.equal(result.status, 0, output);
  return output;
}
const install = () => run(process.execPath, cli, 'install');
const read = file => readFileSync(join(dir, file), 'utf8');
const skills = '.agents/skills';
const file = stage => skills + '/speckit-' + stage + '/SKILL.md';
const registry = '.specify/presets/.registry';
const commands = () => readdirSync(join(dir, skills)).filter(x => x.startsWith('speckit-')).sort();
const snapshot = () => Object.fromEntries(commands().map(x => [x, read(skills + '/' + x + '/SKILL.md')]));
run('specify', 'init', '--here', '--integration', 'codex', '--script', script, '--ignore-agent-tools');
assert.equal(JSON.parse(read('.specify/init-options.json')).speckit_version, version);
const original = snapshot();
const feature = '.specify/feature.json';
writeFileSync(join(dir, feature), '{"feature_directory":"specs/007-example"}\n');
const selected = read(feature);

// A local change to the final stage must prevent even the first substitution.
appendFileSync(join(dir, file('converge')), '\nLocal instructions\n');
const customized = snapshot();
assert.match(install(), /Spec Kit preset skipped/i);
assert.deepEqual(snapshot(), customized);
assert(!existsSync(join(dir, registry)));
writeFileSync(join(dir, file('converge')), original['speckit-converge']);
assert.match(install(), /Spec Kit preset installed/i);
const installed = snapshot();
assert.deepEqual(commands(), Object.keys(original));
const entry = JSON.parse(read(registry)).presets[id];
assert.equal(entry.enabled, true);
assert.equal(entry.version, JSON.parse(readFileSync(join(pkg, 'package.json'))).version);
assert.deepEqual(entry.registered_commands.codex.toSorted(), stages.map(s => 'speckit.' + s).sort());
for (const [name, before] of Object.entries(original)) {
  const stage = name.slice('speckit-'.length);
  const after = installed[name];
  if (!stages.includes(stage)) {
    assert.equal(after, before);
    continue;
  }
  const marker = '<!-- agent-verification-harness:' + stage + ' -->';
  assert.equal(after.split(marker).length, 2, stage);
  const core = before.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
  assert(after.replaceAll('\r\n', '\n').includes(core.replaceAll('\r\n', '\n')), name + ' lost upstream instructions');
}
const state = read(registry);
assert.match(install(), /Spec Kit preset already installed/i);
assert.deepEqual(snapshot(), installed);
assert.equal(read(registry), state);
assert.equal(read(feature), selected);
run('specify', 'preset', 'remove', id);
assert(!JSON.parse(read(registry)).presets[id]);
for (const stage of stages) assert(!read(file(stage)).includes('agent-verification-harness:'));
assert.equal(read(feature), selected);
assert.match(install(), /Spec Kit preset installed/i);
assert.deepEqual(snapshot(), installed);
appendFileSync(join(dir, file('plan')), '\nLocal planning guidance\n');
const edited = snapshot();
const editedState = read(registry);
assert.match(install(), /Spec Kit preset skipped/i);
assert.deepEqual(snapshot(), edited);
assert.equal(read(registry), editedState);
assert.equal(read(feature), selected);
console.log('Passed packed install, customization, repeat, removal and reinstall', version, script);
