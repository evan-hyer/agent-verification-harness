export function differences(f, {opp,tasks}, stage, won, priorId) {
  const failures = [];
  if (!opp || opp.Id !== f.id || opp.OwnerId !== f.owner || opp.Amount !== 12500) failures.push('opportunity');
  if (opp?.StageName !== stage || opp?.IsWon !== won) failures.push('stage');
  const expected = won || priorId ? 1 : 0;
  if (tasks.length !== expected) failures.push('task-count');
  if (expected && tasks.length === 1) {
    const [t] = tasks;
    if (!t.Id || (priorId && t.Id !== priorId)) failures.push('task-identity');
    if (t.WhatId !== f.id || t.OwnerId !== f.owner) failures.push('task-assignment');
    if (t.Subject !== 'Schedule customer kickoff' || t.Status !== 'Not Started') failures.push('task-content');
    if (t.ActivityDate !== f.due) failures.push('task-date');
  }
  return failures;
}

export async function exercise(org, route, browser, results = []) {
  if (!['rest','lightning'].includes(route)) throw Error('Unknown route');
  const record = (name,errors) => results.push({case:name,status:errors.length?'fail':'pass',errors});
  await org.fixture(async f => {
    record('initial',differences(f,await f.state(),org.open,false));
    if (route === 'lightning') await browser(org,f);
    else await f.update({StageName:org.won});
    const first = await f.state();
    record('won',differences(f,first,org.won,true));
    if (route === 'lightning') return;
    const original = first.tasks[0]?.Id;
    await f.update({StageName:org.won});
    record('repeat',differences(f,await f.state(),org.won,true,original));
    await f.update({StageName:org.open});
    record('reopen',differences(f,await f.state(),org.open,false,original));
    await f.update({StageName:org.won});
    record('rewin',differences(f,await f.state(),org.won,true,original));
    // Inject a real duplicate into this disposable fixture and require the same observer to reject it.
    await f.duplicate();
    const bad = await f.state();
    const detected = differences(f,bad,org.won,true,original);
    record('duplicate-control',bad.tasks.length === 2 && detected.join() === 'task-count' ? [] : ['control-missed']);
  });
  if (route === 'rest') {
    await org.fixture(async f => {
      await f.update({StageName:org.lost});
      record('lost',differences(f,await f.state(),org.lost,false));
    });
    await org.fixture(async f => {
      const replies = await Promise.allSettled([f.update({StageName:org.won}),f.update({StageName:org.won})]);
      const errors = differences(f,await f.state(),org.won,true);
      if (replies.some(r=>r.status !== 'fulfilled')) errors.push('parallel-request');
      record('parallel',errors);
    });
  }
  return results;
}
