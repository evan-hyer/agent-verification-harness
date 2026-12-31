import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { plan, judge } from '../verify.mjs';
import { connect, cli } from './org.mjs';
import { lightning } from './lightning.mjs';
import { exercise } from './checks.mjs';
import { apex } from './apex.mjs';

function sourceDigest() {
  const root = fileURLToPath(new URL('../force-app/',import.meta.url));
  const hash = createHash('sha256');
  const files = readdirSync(root,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
    .map(e=>join(e.parentPath,e.name).slice(root.length).replaceAll('\\','/')).sort();
  if (!files.length) throw Error('Missing sample');
  for (const file of files) hash.update(JSON.stringify([file,createHash('sha256').update(readFileSync(join(root,file))).digest('hex')]));
  return hash.digest('hex');
}

async function main() {
  const [alias,...extra] = process.argv.slice(2);
  if (!alias || extra.length > 1 || (extra.length && extra[0] !== '--deploy')) throw Error('Usage');
  const p = plan(readFileSync(new URL('./contract.json',import.meta.url)),sourceDigest(),'local');
  const evidence = {version:1,candidate:p.candidate,contract:p.contract,gate:p.gate,results:[]};
  const diagnostics = [];
  const org = await connect(alias);
  if (extra.length) {
    const result = cli(['project','deploy','start','--target-org',alias,'--source-dir','force-app','--wait','5']);
    if (result.status !== 'Succeeded' || !result.success || sourceDigest() !== p.candidate) throw Error('Deployment incomplete');
    diagnostics.push({deployment:'succeeded'});
  }
  for (const check of p.checks) {
    const start = Date.now();
    const rows = [];
    try {
      if (check.id === 'apex') rows.push(...await apex(alias));
      else await exercise(org,check.id,lightning,rows);
      if (check.id !== 'apex') rows.push({case:'cleanup',status:'pass'});
      diagnostics.push({check:check.id,cases:rows.length,elapsedMs:Date.now()-start});
    } catch (e) {
      if (check.id !== 'apex') rows.push({case:'cleanup',status:'error'});
      const safe = /^Lightning could not complete step: [a-zA-Z ]+$/.test(e.message) ||
        /^Salesforce [A-Z]+ HTTP [0-9]+ [A-Z_]+$/.test(e.message);
      diagnostics.push({check:check.id,error:safe?e.message:'Execution or cleanup failed. Check CLI, browser and lab configuration.'});
    }
    for (const row of rows) {
      evidence.results.push({check:check.id,runner:check.runner,environment:check.environment,case:row.case,status:row.status});
      if (row.errors?.length) diagnostics.push({check:check.id,case:row.case,errors:row.errors});
    }
  }
  const report = judge(p,evidence);
  console.log(JSON.stringify({report,evidence,diagnostics,source:'local force-app digest',deployedByRun:!!extra.length},null,2));
  return {pass:0,fail:1,incomplete:2}[report.verdict];
}
try { process.exitCode = await main(); }
catch { console.log(JSON.stringify({verdict:'invalid',error:'Check the active scratch alias, authentication, metadata and contract. Usage: npm run sales -- <scratch-alias>'})); process.exitCode=3; }
