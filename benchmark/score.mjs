function outcome(row) {
  if (row.unsupported) return 'unsupported';
  if (row.actual === row.expected) return 'correct';
  if (row.accepted && row.expected !== 'pass') return 'falsePass';
  if (row.accepted === false && row.expected === 'pass') return 'falseBlock';
  return 'wrong';
}

export function compare(before, after) {
  if (!before.length || before.length !== after.length || new Set(before.map(r => r.id)).size !== before.length)
    throw Error('Missing or duplicate benchmark cases');
  const cases = before.map((a,i) => {
    const b = after[i];
    const {id, group, expected} = a;
    if (id !== b.id || group !== b.group || expected !== b.expected) throw Error('Mismatched cases');
    const observation = row => ({outcome:outcome(row), actual:row.actual, accepted:row.accepted});
    return {id,group,expected,base:observation(a),candidate:observation(b)};
  });
  const paired = cases.filter(c => c.base.outcome !== 'unsupported' && c.candidate.outcome !== 'unsupported');
  const count = side => paired.filter(c => c[side].outcome === 'correct').length;
  const ids = predicate => cases.filter(predicate).map(c => c.id);
  const failures = ids(c => c.candidate.outcome !== 'correct');
  return {verdict:failures.length ? 'fail' : 'pass',
    common:{total:paired.length,base:count('base'),candidate:count('candidate')},
    improved:ids(c => c.base.outcome !== 'correct' && c.base.outcome !== 'unsupported' && c.candidate.outcome === 'correct'),
    regressed:ids(c => c.base.outcome === 'correct' && c.candidate.outcome !== 'correct'),
    gained:ids(c => c.base.outcome === 'unsupported' && c.candidate.outcome === 'correct'),
    failures,cases};
}

export function summary({base,candidate,verdict,common,improved,regressed,gained,failures,cases}) {
  const lines = [
    '### Verification benchmark · '+verdict,
    base.revision.slice(0,12)+' → '+candidate.revision.slice(0,12)+(candidate.changed ? ' + local changes' : ''),
    'Common cases '+common.base+'/'+common.total+' → '+common.candidate+'/'+common.total+
      ' · '+improved.length+' improved · '+regressed.length+' regressed · '+gained.length+' newly covered',
    '',
    '| Scope | Cases | Base correct | Candidate correct |',
    '| --- | ---: | ---: | ---: |'
  ];
  const tally = (rows,side) => {
    const supported = rows.filter(c => c[side].outcome !== 'unsupported');
    return supported.length ? supported.filter(c => c[side].outcome === 'correct').length+'/'+supported.length : 'unsupported';
  };
  for (const group of new Set(cases.map(c => c.group))) {
    const rows = cases.filter(c => c.group === group);
    lines.push('| '+group+' | '+rows.length+' | '+tally(rows,'base')+' | '+tally(rows,'candidate')+' |');
  }
  lines.push('');
  for (const side of ['base','candidate']) {
    const counts = label => cases.filter(c => c[side].outcome === label).length;
    const unsafe = cases.filter(c => c[side].outcome === 'unsupported' && c[side].accepted && c.expected !== 'pass');
    lines.push(side+' · '+counts('falsePass')+' false passes · '+counts('falseBlock')+' false blocks'+
      (unsafe.length ? ' · accepted without support '+unsafe.map(c => c.id).join(', ') : ''),'');
  }
  if (improved.length) lines.push('Improved '+improved.join(', '));
  if (regressed.length) lines.push('Regressed '+regressed.join(', '));
  for (const id of failures) {
    const row = cases.find(c => c.id === id);
    lines.push('- '+id+' · '+row.candidate.outcome+' · expected '+row.expected);
  }
  return lines.join('\n')+'\n';
}
