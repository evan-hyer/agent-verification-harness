#!/usr/bin/env node
import { copyFileSync, constants, lstatSync, mkdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { installPreset, replaceFile } from './speckit.mjs';

const name = 'agent-verification-harness';
const root = fileURLToPath(new URL('../', import.meta.url));
const usage = `agent-verification-harness install [--claude] [--global]
agent-verification-harness demo
agent-verification-harness plan CONTRACT SHA256 local|merge|release
agent-verification-harness judge CONTRACT SHA256 local|merge|release EVIDENCE

Install defaults to .agents/skills in the current directory.
--claude selects .claude/skills. --global selects your home directory.
An unmodified 0.1.0 or 0.2.0 skill can be upgraded. Local Codex installs also try
the bundled preset in supported Spec Kit projects. Demo runs locally without credentials.`;

function install(flags) {
  if (flags.some(s=>!['--global','--claude'].includes(s)) || new Set(flags).size !== flags.length)
    throw Error(usage);
  let dir = flags.includes('--global') ? homedir() : process.cwd();
  for (const part of [flags.includes('--claude') ? '.claude' : '.agents','skills']) {
    dir = join(dir,part);
    const entry = lstatSync(dir,{throwIfNoEntry:false});
    if (!entry) mkdirSync(dir);
    else if (!entry.isDirectory() || entry.isSymbolicLink()) throw Error('Refusing linked or non-directory skill parent.');
  }
  const target = join(dir,name);
  const files = [
    ['SKILL.md', 'skills/'+name+'/SKILL.md'],
    ['agents/openai.yaml', 'skills/'+name+'/agents/openai.yaml'],
    ...['verify.mjs','demo.mjs','ledger.mjs','contract.json'].map(f=>['scripts/'+f, f])
  ];
  const current = lstatSync(target,{throwIfNoEntry:false});
  if (current) {
    const refuse = () => { throw Error('An existing skill differs. Review or move it before reinstalling. No files overwritten.'); };
    const stat = p => lstatSync(join(target,p),{throwIfNoEntry:false});
    if (!current.isDirectory() || !stat('agents')?.isDirectory() ||
        (stat('scripts') && !stat('scripts').isDirectory())) refuse();
    const normalized = bytes => Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1');
    const hash = bytes => createHash('sha256').update(normalized(bytes)).digest('hex');
    const versions = new Map([
      ['f505650d469ec3bbb50249e0b23198d2e3ab60ddcd0ee1095b11d1ed0c0a7e98','0.1.0'],
      ['609d9e0b3c21f259f11c6684abb54691f4f881651659c87762f77cd521394eb5','0.2.0']
    ]);
    if (!stat('SKILL.md')?.isFile()) refuse();
    const version = versions.get(hash(readFileSync(join(target,'SKILL.md'))));
    const instructionsOnly = version === '0.2.0' && !stat('scripts');
    const changes = [];
    for (const [dest,src] of files) {
      if (instructionsOnly && dest.startsWith('scripts/')) continue;
      if (!stat(dest)?.isFile()) refuse();
      const path = join(target,dest);
      const before = readFileSync(path);
      const after = readFileSync(join(root,src));
      if (normalized(before).equals(normalized(after))) continue;
      if (!version || !(dest === 'SKILL.md' || (src === 'verify.mjs' &&
          hash(before) === '1b4ad4eaadb3169c72968b5507239f2e9340dae33c842e0fa1b4606192c8968a'))) refuse();
      changes.unshift({path,before,after});
    }
    if (instructionsOnly) {
      mkdirSync(join(target,'scripts'));
      for (const [dest,src] of files.slice(2)) copyFileSync(join(root,src),join(target,dest),constants.COPYFILE_EXCL);
    }
    for (const {path,before,after} of changes) replaceFile(path,before,after);
    console.log((version ? 'Upgraded '+version+' skill: ' : 'Already installed: ')+target);
    return;
  }
  mkdirSync(target);
  for (const subdir of ['agents','scripts']) mkdirSync(join(target,subdir));
  for (const [dest,src] of files) copyFileSync(join(root,src),join(target,dest),constants.COPYFILE_EXCL);
  console.log('Installed '+target);
}

try {
  const [command,...args] = process.argv.slice(2);
  if (!command || ['--help','-h'].includes(command)) console.log(usage);
  else if (command === 'install') {
    install(args);
    if (!args.length) installPreset(process.cwd());
  }
  else if ((command === 'demo' && !args.length) || (command === 'plan' && args.length === 3) ||
           (command === 'judge' && args.length === 4)) {
    const script = command === 'demo' ? ['demo.mjs'] : ['verify.mjs',command,...args];
    const child = spawnSync(process.execPath,[join(root,script[0]),...script.slice(1)],{stdio:'inherit'});
    process.exitCode = child.status ?? 3;
  } else throw Error(usage);
} catch (error) {
  console.error(error.message);
  process.exitCode = 3;
}
