import { realpathSync, readFileSync, statSync } from 'node:fs';
import { join, relative, isAbsolute, sep } from 'node:path';
import { readJson } from './verify.mjs';

// Structural inspection only. Never run code from the target repository.
export function inspect(root, feature, stage) {
  root = realpathSync(root);
  if (!/^specs\/[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(feature)) throw Error('Use specs/<full-directory-name>');
  const required = new Map([['draft',['spec.md']],['design',['spec.md','plan.md']],['implementation',['spec.md','plan.md','tasks.md']]]).get(stage);
  if (!required) throw Error('Stage must be draft, design or implementation');
  function file(path) {
    const canonical = realpathSync(join(root,path));
    const rel = relative(root,canonical);
    if (isAbsolute(rel) || rel.split(sep).join('/') !== path) throw Error('Unexpected path resolution: '+path);
    return canonical;
  }
  function optional(path) {
    try { return readJson(readFileSync(file(path))); }
    catch (e) { if (e.code !== 'ENOENT') throw e; return {}; }
  }
  const active = optional('.specify/feature.json').feature_directory ?? null;
  const version = optional('.specify/init-options.json').speckit_version ?? null;
  const missing = required.filter(name => {
    try {
      const path = file(feature+'/'+name);
      return !statSync(path).isFile() || !readFileSync(path,'utf8').trim();
    } catch (e) { if (e.code !== 'ENOENT') throw e; return true; }
  });
  return {feature, stage, version, active, pointerMismatch:active !== feature,
    missing, status:missing.length ? 'missing-documents':'documents-present', verified:false};
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  try {
    const out = inspect(...process.argv.slice(2));
    console.log(JSON.stringify(out));
    process.exitCode = out.missing.length ? 2 : 0;
  } catch (error) {
    console.log(JSON.stringify({status:'invalid',reason:error.message}));
    process.exitCode = 3;
  }
}
