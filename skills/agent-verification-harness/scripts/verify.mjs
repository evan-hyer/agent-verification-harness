import { readFileSync, realpathSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const demand = (ok, message) => { if (!ok) throw new Error(message); };
const id = value => typeof value === 'string' && /^[a-zA-Z0-9_.-]+$/.test(value);
const unique = values => new Set(values).size === values.length;
const states = ['pass', 'fail', 'flaky', 'blocked', 'error', 'skipped'];
const plans = new WeakSet();
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
function fields(value, allowed) {
  demand(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(k => allowed.includes(k)), 'Unexpected fields');
}
// Parse syntax first. Scan JSON tokens separately because JSON.parse keeps the last duplicate.
export function readJson(bytes) {
  const text = typeof bytes === 'string' ? bytes : new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  const parsed = JSON.parse(text);
  const stack = [];
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"(?:\s*:)?|[{}]/g)) {
    if (token === '{') stack.push(new Set());
    else if (token === '}') stack.pop();
    else if (token.endsWith(':')) {
      const name = JSON.parse(token.slice(0,-1));
      demand(!stack.at(-1).has(name), 'Duplicate JSON field');
      stack.at(-1).add(name);
    }
  }
  return parsed;
}

const record = value => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length;
const exampleKey = e => e.claim + '/' + e.id;

// Inventory checks run before gate filtering. An example can require several
// observations, but only observations at the selected gate need results now.
function reconcile(spec) {
  const findings = [];
  const claims = new Set(spec.obligations.map(o => o.claim));
  const checks = new Map(spec.checks.map(c => [c.id, c]));
  const examples = new Map();
  demand(Array.isArray(spec.examples), 'Invalid examples');
  for (const e of spec.examples) {
    fields(e, ['claim','id','input','expected','checks']);
    demand(id(e.id) && claims.has(e.claim), 'Invalid example or undeclared claim');
    const key = exampleKey(e);
    demand(!examples.has(key), 'Duplicate example ' + key);
    examples.set(key, e);
    demand(record(e.input) && (e.expected === null || record(e.expected)), 'Invalid input or expectation ' + key);
    demand(Array.isArray(e.checks) && unique(e.checks) && e.checks.every(id), 'Invalid example checks ' + key);
    if (e.expected === null) findings.push({claim:e.claim, key, status:'unresolved'});
    if (!e.checks.length) findings.push({claim:e.claim, key, status:'missing-check'});
    for (const name of e.checks) {
      const c = checks.get(name);
      demand(!c || c.claim === e.claim, 'Example mapped to wrong claim ' + key);
      if (!c?.cases.includes(e.id)) findings.push({
        claim:e.claim, key:name + '/' + e.id, status:c ? 'missing-case' : 'missing-check'
      });
    }
  }
  for (const c of spec.checks) for (const name of c.cases) {
    if (!examples.get(c.claim + '/' + name)?.checks.includes(c.id)) {
      findings.push({claim:c.claim, key:c.id + '/' + name, status:'missing-example'});
    }
  }
  return findings;
}

// Compare independent approved inputs and expectations, including the required
// execution paths. Additions are allowed. Reordering a mapping is immaterial.
function approvedChanges(spec, approved) {
  demand(approved.examples && !approved.findings, 'Expected complete approved examples');
  function inventory(source) {
    const paths = new Map(source.checks.map(({id, claim, runner, environment, from}) =>
      [id, {id, claim, runner, environment, from}]));
    return new Map((source.examples ?? []).map(e => [exampleKey(e), {
      input:e.input, expected:e.expected, checks:[...e.checks].sort().map(id => paths.get(id))
    }]));
  }
  const current = inventory(spec);
  const baseline = inventory(approved);
  return approved.examples.filter(e => !isDeepStrictEqual(current.get(exampleKey(e)), baseline.get(exampleKey(e))))
    .map(e => ({claim:e.claim, key:exampleKey(e), status:'approval-required'}));
}

// Pin the contract bytes independently of the candidate. This is identity, not authentication.
export function plan(bytes, candidate, gate, approvedBytes) {
  const spec = readJson(bytes);
  fields(spec,['version','obligations','checks','examples']);
  demand(typeof candidate === 'string' && /^[0-9a-f]{64}$/.test(candidate), 'Expected a SHA-256 candidate digest');
  demand(spec.version === 1 && Array.isArray(spec.checks) && spec.checks.length, 'Invalid contract');
  demand(['local','merge','release'].includes(gate), 'Unknown gate');
  demand(unique(spec.checks.map(c => c.id)), 'Duplicate check');
  const levels = ['local','merge','release'];
  demand(Array.isArray(spec.obligations) && spec.obligations.length, 'Missing obligation inventory');
  const key = c => [c.claim,c.from,c.environment].join('/');
  demand(unique(spec.obligations.map(key)), 'Duplicate obligation');
  for (const o of spec.obligations) {
    fields(o,['claim','from','environment']);
    demand(id(o.claim) && id(o.environment) && levels.includes(o.from), 'Invalid obligation');
    demand(spec.checks.some(c => key(c) === key(o)), 'Unmapped obligation ' + key(o));
  }
  for (const c of spec.checks) {
    fields(c,['id','claim','environment','runner','from','cases']);
    demand(spec.obligations.some(o => key(c) === key(o)), 'Undeclared obligation ' + key(c));
    demand([c.id,c.claim,c.environment,c.runner].every(id) && levels.includes(c.from), 'Invalid check');
    demand(Array.isArray(c.cases) && c.cases.length && unique(c.cases) && c.cases.every(id), 'Invalid case inventory');
  }
  const checks = spec.checks.filter(c => levels.indexOf(c.from) <= levels.indexOf(gate));
  demand(checks.length, 'Empty gate');
  const findings = spec.examples === undefined ? [] : reconcile(spec);
  const result = { version: 1, contract: digest(bytes), candidate, gate, checks };
  if (spec.examples !== undefined) result.examples = spec.examples;
  if (approvedBytes !== undefined) {
    const approved = plan(approvedBytes, candidate, 'release');
    result.approvedContract = approved.contract;
    findings.push(...approvedChanges(spec, approved));
  }
  if (findings.length) Object.assign(result, {verdict:'incomplete', findings});
  freeze(result);
  plans.add(result);
  return result;
}

export function judge(p, evidence) {
  demand(plans.has(p), 'Expected a validated plan');
  fields(evidence,['version','contract','candidate','gate','results']);
  demand(evidence.version === 1 && Array.isArray(evidence.results), 'Invalid evidence');
  for (const key of ['contract','candidate','gate']) demand(evidence[key] === p[key], 'Mismatched ' + key);
  const rows = new Map();
  for (const r of evidence.results) {
    fields(r,['check','case','environment','runner','status']);
    const c = p.checks.find(c => c.id === r.check);
    demand(c && c.cases.includes(r.case), 'Unexpected check or case');
    demand(c.environment === r.environment && c.runner === r.runner, 'Wrong environment or runner');
    demand(states.includes(r.status), 'Unknown status');
    const key = r.check + '/' + r.case;
    demand(!rows.has(key), 'Duplicate result ' + key);
    rows.set(key, r.status);
  }
  const findings = [...(p.findings ?? [])];
  for (const c of p.checks) for (const name of c.cases) {
    const key = c.id + '/' + name;
    const status = rows.get(key) ?? 'missing';
    if (status !== 'pass') findings.push({ claim: c.claim, key, status });
  }
  const verdict = findings.some(f => f.status === 'fail') ? 'fail' : findings.length ? 'incomplete' : 'pass';
  return { gate: p.gate, candidate: p.candidate, contract: p.contract, verdict, findings,
    ...(p.approvedContract ? {approvedContract:p.approvedContract} : {}),
    trust: 'local-unattested', authorizesRelease: false };
}

if (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const [command, file, candidate, gate, result] = process.argv.slice(2);
    demand(['plan','judge'].includes(command), 'Usage: node verify.mjs plan|judge CONTRACT SHA256 GATE [RESULTS]');
    const approved = process.env.AVH_APPROVED_CONTRACT;
    const p = plan(readFileSync(file), candidate, gate, approved === undefined ? undefined : readFileSync(approved));
    const out = command === 'plan' ? p : judge(p, readJson(readFileSync(result)));
    console.log(JSON.stringify(out, null, 2));
    process.exitCode = ({ pass: 0, fail: 1, incomplete: 2 })[out.verdict] ?? 0;
  } catch (e) {
    console.log(JSON.stringify({ verdict: 'invalid', reason: e.message }));
    process.exitCode = 3;
  }
}
