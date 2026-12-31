#!/usr/bin/env node
import { copyFileSync, constants, lstatSync, mkdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { join } from 'node:path';

const name = 'agent-verification-harness';
const root = fileURLToPath(new URL('../', import.meta.url));
const usage = `agent-verification-harness install [--claude] [--global]
agent-verification-harness demo
agent-verification-harness plan CONTRACT SHA256 local|merge|release
agent-verification-harness judge CONTRACT SHA256 local|merge|release EVIDENCE

Install defaults to .agents/skills in the current directory.
--claude selects .claude/skills. --global selects your home directory.
No existing skill is overwritten. Demo runs locally without credentials.`;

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
    const unchanged = current.isDirectory() && ['agents','scripts'].every(d=>
      lstatSync(join(target,d),{throwIfNoEntry:false})?.isDirectory()) &&
      files.every(([dest,src])=>lstatSync(join(target,dest),{throwIfNoEntry:false})?.isFile() &&
        readFileSync(join(target,dest)).equals(readFileSync(join(root,src))));
    if (!unchanged) throw Error('An existing skill differs. Review or move it before reinstalling. No files overwritten.');
    console.log('Already installed: '+target);
    return;
  }
  mkdirSync(target);
  for (const subdir of ['agents','scripts']) mkdirSync(join(target,subdir));
  for (const [dest,src] of files) copyFileSync(join(root,src),join(target,dest),constants.COPYFILE_EXCL);
  console.log('Installed '+target+'\nAsk your agent to use '+name+' to verify a feature.');
}

try {
  const [command,...args] = process.argv.slice(2);
  if (!command || ['--help','-h'].includes(command)) console.log(usage);
  else if (command === 'install') install(args);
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
