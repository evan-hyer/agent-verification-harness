// Regrade each stable release on the first-parent history against one suite.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {revisions,run,suiteId} from '../../benchmark/run.mjs';
import {compare} from '../../benchmark/score.mjs';

const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
const history = new Set(git('rev-list','--first-parent','HEAD').split('\n'));
const releases = git('tag','-l','--sort=version:refname').split('\n')
  .filter(tag => /^v\d+\.\d+\.\d+$/.test(tag))
  .filter(tag => history.has(git('rev-list','-1',tag)));
if (releases.length < 2) throw Error('Fetch full release history before building the site');
const reports = [];
let previous;
for (const tag of releases) {
  const {candidate} = revisions(tag,tag);
  const rows = run(candidate);
  const current = {tag,revision:candidate.revision};
  if (previous) {
    const report = compare(previous.rows,rows);
    reports.unshift({from:previous.current,to:current,...report});
    console.log(previous.current.tag,tag,report.common,report.verdict);
  }
  previous = {current,rows};
}
writeFileSync('docs/benchmarks.json',JSON.stringify({
  suite:git('rev-parse','HEAD'),suiteId,node:process.version,reports
})+'\n');
