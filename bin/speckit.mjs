import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync,
  rmdirSync, rmSync, unlinkSync, writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { readJson } from '../verify.mjs';

const id = 'agent-verification-harness';
const source = fileURLToPath(new URL('../speckit/', import.meta.url));
const stages = ['specify','clarify','plan','tasks','analyze','implement','converge'];
const skill = stage => '.agents/skills/speckit-' + stage + '/SKILL.md';
const presets = '.specify/presets';
const registry = presets + '/.registry';
const stat = path => lstatSync(path, {throwIfNoEntry:false});
const text = bytes => bytes.toString('utf8').replaceAll('\r\n','\n');
const requireSafe = (ok, reason) => { if (!ok) throw Error(reason); };

// Only traverse plain directories. Never follow links out of the target project.
function directory(path) {
  const entry = stat(path);
  requireSafe(!entry || entry.isDirectory(), 'Linked or invalid directory: ' + path);
  return Boolean(entry);
}

function read(path) {
  const entry = stat(path);
  requireSafe(entry?.isFile() && entry.nlink === 1, 'Missing, linked or invalid file: ' + path);
  return readFileSync(path);
}

function projectInfo(root) {
  const at = path => join(root,'.specify',path);
  const options = readJson(read(at('init-options.json')));
  const {speckit_version:version, script} = options;
  requireSafe(['1.1.3','1.5.1'].includes(version), 'Supported Spec Kit versions are 1.1.3 and 1.5.1.');
  const project = readJson(read(at('integration.json')));
  requireSafe(options.integration === 'codex' && options.ai_skills === true &&
    project.version === version && project.default_integration === 'codex' &&
    project.integration === 'codex' && isDeepStrictEqual(project.installed_integrations,['codex']) &&
    ['ps','sh'].includes(script) && project.integration_settings?.codex?.script === script,
    'Expected a single matching Codex integration with PowerShell or Bash scripts.');
  directory(at('templates'));
  for (const path of ['extensions.yml','extensions','templates/overrides','templates/commands']) {
    requireSafe(!stat(at(path)), 'Review the existing Spec Kit customization at .specify/' + path + '.');
  }
  for (const stage of stages) directory(dirname(join(root, skill(stage))));
  const presetDir = at('presets');
  const entries = directory(presetDir) ? readdirSync(presetDir) : [];
  const removed = entries.length === 1 && entries[0] === '.registry' &&
    isDeepStrictEqual(readJson(read(join(root,registry))),{schema_version:'1.0',presets:{}});
  requireSafe(removed || !entries.length ||
    (entries.length === 2 && entries.includes(id) && entries.includes('.registry')),
    'Existing preset state requires review. No preset files changed.');
  return {version,script,removed};
}

function render(work, {version,script,removed}) {
  const env = {...process.env, PYTHONUTF8:'1', NO_COLOR:'1'};
  for (const key of Object.keys(env)) if (/^(SPECIFY_|PYTHONPATH$|PYTHONHOME$)/i.test(key)) delete env[key];
  // npm prepends project-controlled bin directories. Use a separately installed CLI.
  const pathKey = Object.keys(env).find(key => /^path$/i.test(key)) ?? 'PATH';
  env[pathKey] = (env[pathKey] ?? '').split(delimiter).filter(path =>
    isAbsolute(path) && resolve(path) !== process.cwd() && !/(^|[\\/])node_modules([\\/]|$)/i.test(path)
  ).join(delimiter);
  function cli(...args) {
    const result = spawnSync('specify',args,{
      cwd:work, env, windowsHide:true, encoding:'utf8', timeout:60000, stdio:['ignore','pipe','pipe']
    });
    requireSafe(result.status === 0, 'Could not run specify ' + args[0] +
      '. Check that the trusted Spec Kit ' + version + ' CLI is on PATH and retry install.');
    return result.stdout;
  }
  requireSafe(readJson(cli('version','--json')).cli_version === version,
    'Put Spec Kit ' + version + ' on PATH and retry install.');
  // Use only bundled core templates and our package. No project scripts run here.
  cli('init','--here','--non-interactive','--integration','codex','--script',script,'--ignore-agent-tools');
  const baseline = new Map(stages.map(stage => [skill(stage), read(join(work,skill(stage)))]));
  cli('preset','add','--dev',source);
  const files = new Map();
  const add = path => files.set(path,read(join(work,path)));
  add(presets + '/' + id + '/preset.yml');
  for (const stage of stages) {
    const path = skill(stage);
    add(path);
    const original = text(baseline.get(path));
    const body = original.slice(original.indexOf('## User Input')).trim();
    const rendered = text(files.get(path));
    const marker = '<!-- ' + id + ':' + stage + ' -->';
    requireSafe(body.startsWith('## User Input') && rendered.includes(body) &&
      rendered.split(marker).length === 2 && !rendered.includes('{CORE_TEMPLATE}'),
      'Spec Kit failed to preserve the ' + stage + ' command.');
    for (const dir of ['commands','.composed']) add(presets + '/' + id + '/' + dir + '/speckit.' + stage + '.md');
  }
  add(registry);
  const registered = readJson(files.get(registry)).presets?.[id];
  requireSafe(registered?.enabled === true && stages.every(stage =>
    registered.registered_skills?.codex?.includes('speckit-' + stage)),
    'Spec Kit did not register all seven skills.');
  if (removed) {
    // Native removal restores the command bodies but normalizes skill metadata.
    cli('preset','remove',id);
    for (const path of [...baseline.keys(),registry]) baseline.set(path,read(join(work,path)));
  }
  return {baseline, files};
}

// An existing install is accepted only if it still matches the official render.
function installed(root, files) {
  const dir = join(root,presets);
  if (!directory(dir) || readdirSync(dir).length === 0) return false;
  const entries = readdirSync(dir);
  requireSafe(entries.length === 2 && entries.includes(id) && entries.includes('.registry'),
    'Existing preset state requires review. No preset files changed.');
  for (const sub of ['', 'commands', '.composed']) directory(join(dir,id,sub));
  for (const [path, expected] of files) {
    const current = read(join(root,path));
    if (path === registry) {
      const actual = readJson(current);
      const wanted = readJson(expected);
      if (actual.presets?.[id]) actual.presets[id].installed_at = wanted.presets[id].installed_at;
      requireSafe(isDeepStrictEqual(actual,wanted), 'Existing preset registry differs. Review it before reinstalling.');
    } else requireSafe(text(current) === text(expected), 'Preserving changed file ' + path);
  }
  return true;
}

export function replaceFile(path, before, after) {
  const temp = path + '.' + randomUUID() + '.tmp';
  writeFileSync(temp,after,{flag:'wx'});
  try {
    requireSafe(read(path).equals(before), 'File changed during installation: ' + path);
    renameSync(temp,path);
  } finally { if (stat(temp)) unlinkSync(temp); }
}

// Commit only the generated skill files and the new preset tree, registry last.
export function applyRender(root, {baseline,files}) {
  if (!baseline.has(registry) && installed(root,files)) return 'already installed';
  const originals = new Map();
  for (const [path, pristine] of baseline) {
    const current = read(join(root,path));
    requireSafe(text(current) === text(pristine), 'Preserving changed file ' + path);
    originals.set(path,current);
  }
  const undo = [];
  try {
    for (const dir of [presets, presets + '/' + id, presets + '/' + id + '/commands', presets + '/' + id + '/.composed']) {
      const path = join(root,dir);
      if (dir === presets && directory(path)) continue;
      mkdirSync(path);
      undo.push(() => rmdirSync(path));
    }
    for (const [path, data] of files) {
      const target = join(root,path);
      const previous = originals.get(path);
      if (previous) {
        replaceFile(target,previous,data);
        undo.push(() => replaceFile(target,data,previous));
      } else {
        writeFileSync(target,data,{flag:'wx'});
        undo.push(() => { if (read(target).equals(data)) unlinkSync(target); });
      }
    }
    return 'installed';
  } catch (error) {
    let failed = false;
    for (const revert of undo.reverse()) {
      try { revert(); } catch { failed = true; }
    }
    if (failed) throw Error('Rollback incomplete. Review .specify/presets and .agents/skills before retrying.', {cause:error});
    throw error;
  }
}

export function installPreset(root) {
  let work;
  try {
    if (!directory(join(root,'.specify'))) return;
    const info = projectInfo(root);
    work = mkdtempSync(join(tmpdir(),'avh-speckit-'));
    const status = applyRender(root,render(work,info));
    console.log('Spec Kit preset ' + status + ' for Codex ' + info.version + '. Use your usual Spec Kit commands in a new session.');
  } catch (error) {
    if (error.cause) throw error;
    console.warn('Spec Kit preset skipped: ' + error.message + ' The standalone skill is available.');
  } finally {
    if (work) rmSync(work,{recursive:true,force:true});
  }
}
