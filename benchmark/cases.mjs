import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const digest = data => createHash('sha256').update(data).digest('hex');
const fixture = path => JSON.parse(readFileSync(new URL(path,import.meta.url)));
const legacy = fixture('../contract.json');
const ledger = fixture('../examples/ledger.json');
const candidate = digest('synthetic application under test');
const approved = JSON.stringify(ledger);
const codes = ['pass','fail','incomplete','invalid'];

// Generate the same bytes for both revisions, without using either one's plan
// to decide which evidence to supply. Expectations include every finding.
export function scenarios() {
  const cases = [];
  function add(id, expected, {gate='local', spec=legacy, edit, evidence, raw, approval} = {}) {
    const contract = structuredClone(spec);
    edit?.(contract);
    const bytes = JSON.stringify(contract);
    const levels = ['local','merge','release'].slice(0,['local','merge','release'].indexOf(gate)+1);
    const results = contract.checks.filter(c => levels.includes(c.from)).flatMap(c =>
      c.cases.map(name => ({check:c.id, case:name, environment:c.environment, runner:c.runner, status:'pass'})));
    const identity = {candidate, contract:digest(bytes), gate};
    const data = {version:1, ...identity, results};
    evidence?.(data);
    const json = JSON.stringify(data);
    cases.push({id, group:spec === ledger ? 'review' : 'evidence', expected, identity, bytes,
      evidence:raw ? raw(json) : json, approval});
  }
  for (const gate of ['local','merge','release']) add('complete-'+gate,'pass',{gate});
  add('empty-discovery','incomplete retry-once/store/conflicting-total:missing retry-once/store/lost-reply:missing',
    {evidence:e => e.results = []});
  add('no-device','incomplete retry-feedback/device/resume-after-disconnect:missing',
    {gate:'release', evidence:e => e.results.pop()});
  for (const status of ['blocked','flaky','skipped','error','fail']) {
    add('denied-read-'+status,(status === 'fail' ? 'fail' : 'incomplete')+' write-only/access/deny-read:'+status,
      {gate:'merge', evidence:e => e.results.at(-1).status = status});
  }
  add('failure-and-gap','fail retry-once/store/lost-reply:fail write-only/access/deny-read:missing',
    {gate:'merge', evidence:e => { e.results[0].status = 'fail'; e.results.pop(); }});
  for (const key of ['contract','candidate','gate']) {
    add('stale-'+key,'invalid',{evidence:e => e[key] = key === 'gate' ? 'merge' : digest('other')});
  }
  for (const key of ['environment','runner','case']) {
    add('wrong-'+key,'invalid',{evidence:e => e.results[0][key] = 'substitute'});
  }
  add('conflicting-results','invalid',{evidence:e => e.results.unshift({...e.results[0],status:'fail'})});
  add('duplicate-field','invalid',{raw:s => s.replace('"status":"pass"','"status":"fail","sta\\u0074us":"pass"')});
  add('unmapped-obligation','invalid',{edit:s => s.checks.pop()});

  const review = (id,expected,options) => add(id,expected,{spec:ledger,...options});
  review('reviewed-clean','pass');
  review('dropped-retry','incomplete retry-once/store/lost-reply:missing-case',{edit:s => s.checks[0].cases.pop()});
  review('unresolved','incomplete retry-once/retry-once/lost-reply:unresolved',{edit:s => s.examples[1].expected = null});
  review('unmapped-case','incomplete retry-once/store/lost-reply:missing-example',{edit:s => s.examples.pop()});
  review('duplicate-example','invalid',{edit:s => s.examples.push(s.examples[0])});
  review('reordered','pass',{approval:approved, edit:s => s.examples.reverse()});
  review('added-case','pass',{approval:JSON.stringify({...ledger,examples:ledger.examples.slice(0,1),
    checks:[{...ledger.checks[0],cases:ledger.checks[0].cases.slice(0,1)}]})});
  const changed = 'incomplete retry-once/retry-once/lost-reply:approval-required';
  const both = 'incomplete retry-once/retry-once/conflicting-total:approval-required' + changed.slice('incomplete'.length);
  review('changed-input',changed,{approval:approved, edit:s => s.examples[1].input.retry++});
  review('changed-expectation',changed,{approval:approved, edit:s => s.examples[1].expected.entries = []});
  review('deleted-case',changed,{approval:approved, edit:s => {s.examples.pop(); s.checks[0].cases.pop();}});
  review('deleted-inventory',both,{approval:approved, edit:s => delete s.examples});
  review('deferred-check',both,{gate:'release',approval:approved,edit:s => {
    s.obligations[0].from = s.checks[0].from = 'release';
  }});
  review('substitute-runner',both,{approval:approved, edit:s => s.checks[0].runner = 'weaker'});
  review('missing-approval-file','invalid',{approval:null});
  return cases;
}

export function gradeJudge(input, {status,stdout}) {
  const report = JSON.parse(stdout);
  const {verdict,findings,trust,authorizesRelease,approvedContract} = report;
  if (codes[status] !== verdict || !verdict) return 'inconsistent exit '+status;
  if (verdict === 'invalid') return typeof report.reason === 'string' && report.reason ? verdict : 'missing reason';
  if (trust !== 'local-unattested' || authorizesRelease !== false) return 'unsafe trust';
  if (!Object.entries(input.identity).every(([key,value]) => report[key] === value)) return 'wrong identity';
  if (approvedContract !== (input.approval ? digest(input.approval) : undefined)) return 'wrong approval';
  if (!Array.isArray(findings)) return 'missing findings';
  const labels = findings.map(f => f.claim+'/'+f.key+':'+f.status).sort();
  return [verdict,...labels].join(' ');
}
