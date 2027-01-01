import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const observerCases = [
  {id:'rest-valid', expected:'pass'},
  {id:'rest-replacement', expected:'rewin/task-identity'},
  {id:'rest-lost-side-effect', expected:'lost/task-count'},
  {id:'rest-parallel-rejection', expected:'parallel/parallel-request'},
  {id:'rest-ineffective-control', expected:'duplicate-control/control-missed'},
  {id:'lightning-valid', expected:'pass'},
  {id:'lightning-missing', expected:'won/task-count'},
  {id:'lightning-wrong-date', expected:'won/task-date'},
  {id:'lightning-duplicate', expected:'won/task-count'},
  {id:'lightning-wrong-owner', expected:'won/task-assignment'}
];

// Only the observer runs here. Synthetic writes return success even if the
// subsequent read reveals a bad side effect, except for the parallel rejection.
function syntheticOrg(fault) {
  const open = 'Prospecting', won = 'Closed Won', lost = 'Closed Lost';
  function fixture(run) {
    const id = 'deal', owner = 'seller', due = '2027-01-02';
    const task = {Id:'first', WhatId:id, OwnerId:owner, ActivityDate:due,
      Subject:'Schedule customer kickoff', Status:'Not Started'};
    let stage = open, pending = false;
    const tasks = [];
    async function update({StageName}) {
      if (pending && fault === 'rest-parallel-rejection') throw Error('Second write rejected');
      pending = true;
      await Promise.resolve();
      pending = false;
      const previous = stage;
      stage = StageName;
      if (stage === lost && fault === 'rest-lost-side-effect') tasks.push(task);
      if (stage !== won || fault === 'lightning-missing') return;
      if (!tasks.length) tasks.push({...task});
      else if (previous === open && fault === 'rest-replacement') tasks[0].Id = 'replacement';
      if (fault === 'lightning-duplicate') tasks.push({...task, Id:'extra'});
      if (fault === 'lightning-wrong-date') tasks[0].ActivityDate = '2027-01-03';
      if (fault === 'lightning-wrong-owner') tasks[0].OwnerId = 'editor';
    }
    async function duplicate() {
      if (fault !== 'rest-ineffective-control') tasks.push({...task, Id:'control'});
    }
    async function state() {
      const opp = {Id:id, OwnerId:owner, Amount:12500, StageName:stage, IsWon:stage === won};
      return {opp, tasks:structuredClone(tasks)};
    }
    return run({id, owner, due, update, duplicate, state});
  }
  return {open, won, lost, fixture};
}

async function observe(exercise, id) {
  const route = id.split('-')[0];
  const browser = (org, f) => f.update({StageName:org.won});
  const rows = await exercise(syntheticOrg(id), route, browser);
  const required = ['initial','won'];
  if (route === 'rest') required.push('repeat','reopen','rewin','duplicate-control','lost','parallel');
  if (!Array.isArray(rows) || rows.length !== required.length ||
      !required.every(name => rows.some(row => row.case === name))) return 'invalid-inventory';
  const failures = [];
  for (const row of rows) {
    if (!Array.isArray(row.errors) || row.status !== (row.errors.length ? 'fail' : 'pass')) return 'invalid-result';
    for (const error of row.errors) failures.push(row.case + '/' + error);
  }
  return failures.sort().join(',') || 'pass';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {exercise} = await import(pathToFileURL(resolve('salesforce/checks.mjs')));
  const results = [];
  for (const {id} of observerCases) results.push(await observe(exercise, id));
  console.log(JSON.stringify(results));
}
