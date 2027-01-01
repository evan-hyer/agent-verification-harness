'use strict';
(async () => {
  const get = id => document.getElementById(id);
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const repo = 'https://github.com/evan-hyer/agent-verification-harness/';
  const response = await fetch('benchmarks.json');
  if (!response.ok) throw Error('Results unavailable');
  const {reports,suite} = await response.json();
  get('suite-link').href = repo + 'tree/' + suite + '/benchmark';
  const versions = get('versions'), filter = get('case-filter');
  const labels = {correct:'Correct',wrong:'Missed',unsupported:'Unsupported',falsePass:'False pass',falseBlock:'False block'};
  const groups = {review:'Reviewed examples',install:'Installer',observer:'Salesforce simulation',evidence:'Evidence'};
  for (const r of reports) versions.add(new Option(r.from.tag + ' → ' + r.to.tag));
  function list() {
    const report = reports[versions.selectedIndex];
    const results = get('results');
    results.replaceChildren();
    for (const [group,title] of Object.entries(groups)) {
      const rows = report.cases.filter(c => c.group === group &&
        (filter.value === 'all' || (filter.value === 'changed' ? c.base.outcome !== c.candidate.outcome : c.candidate.outcome !== 'correct')));
      if (!rows.length) continue;
      results.append(node('h4', title + ' · ' + rows.length));
      for (const c of rows) {
        const entry = node('details',''), heading = node('summary','');
        heading.append(node('span',c.id),node('span',labels[c.base.outcome] + ' → ' + labels[c.candidate.outcome]));
        entry.append(heading,node('code','Expected · ' + c.expected));
        for (const [side,tag] of [['base',report.from.tag],['candidate',report.to.tag]]) {
          entry.append(node('code',tag + ' · ' + (c[side].outcome === 'unsupported' ? 'Unsupported' : c[side].actual)));
        }
        results.append(entry);
      }
    }
    if (!results.children.length) results.append(node('p','No scenarios match this filter.'));
  }
  function render() {
    const r = reports[versions.selectedIndex], n = r.cases.length;
    const correct = r.cases.filter(c => c.candidate.outcome === 'correct').length;
    const unsupported = r.cases.filter(c => c.candidate.outcome === 'unsupported').length;
    get('gate-label').textContent = r.to.tag + '  /  Current gate ' + (r.verdict === 'pass' ? 'passed' : 'failed');
    get('score').textContent = correct + ' / ' + n;
    get('tiles').replaceChildren(...r.cases.map(c => node('span','',c.candidate.outcome)));
    get('breakdown').textContent = correct + ' correct  ·  ' + (n-correct-unsupported) + ' missed  ·  ' + unsupported + ' unsupported';
    const bars = get('bars');
    bars.replaceChildren();
    for (const [tag,number] of [[r.from.tag,r.common.base],[r.to.tag,r.common.candidate]]) {
      const bar = node('div','','bar'), fill = node('span','');
      fill.style.width = (100*number/(r.common.total || 1)) + '%';
      bar.append(fill);
      const line = node('div','','measure');
      line.append(node('span',tag),bar,node('b',number + '/' + r.common.total));
      bars.append(line);
    }
    get('delta').textContent = r.improved.length + ' improved · ' + r.regressed.length + ' regressed · ' + r.gained.length + ' newly covered';
    const link = node('a','Compare source on GitHub ↗');
    link.href = repo + 'compare/' + r.from.tag + '...' + r.to.tag;
    get('compare-links').replaceChildren(link);
    get('case-title').textContent = 'Explore all ' + n + ' scenarios';
    list();
  }
  versions.onchange = render;
  filter.onchange = list;
  render();
  versions.disabled = false;
  get('bench-body').hidden = false;
  get('load-state').hidden = true;
})().catch(() => {
  document.getElementById('load-state').textContent = 'Release results are unavailable. See the suite and methodology below.';
});
