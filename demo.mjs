import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { plan, judge } from './verify.mjs';

const contract = readFileSync(new URL('./contract.json', import.meta.url));
const source = readFileSync(new URL('./ledger.mjs', import.meta.url));
const { ledger } = await import('./ledger.mjs');
for (const broken of [false,true]) {
  const candidate = createHash('sha256').update(source).update(String(broken)).digest('hex');
  const checks = {
    'lost-reply': () => {
      const db = ledger(broken);
      db.write('A', 1234); // Discard the reply after the commit.
      const retry = db.write('A', 1234);
      return retry === 'accepted' && db.entries.length === 1 && db.entries[0].amount === 1234;
    },
    'conflicting-total': () => {
      const db = ledger(broken);
      db.write('A', 1234);
      return db.write('A', 999) === 'conflict' && db.entries.length === 1 && db.entries[0].amount === 1234;
    }
  };
  const results = Object.entries(checks).map(([name, run]) => ({
    check: 'store', case: name, runner: 'node-v1', environment: 'memory', status: run() ? 'pass' : 'fail'
  }));
  for (const gate of ['local','merge','release']) {
    const p = plan(contract, candidate, gate);
    const report = judge(p, { version: 1, contract: p.contract, candidate, gate, results });
    console.log(JSON.stringify({ broken, ...report }));
    const expected = broken ? 'fail' : gate === 'local' ? 'pass' : 'incomplete';
    if (report.verdict !== expected) process.exitCode = 1;
  }
}
