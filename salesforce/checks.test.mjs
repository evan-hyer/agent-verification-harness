import test from 'node:test';
import assert from 'node:assert/strict';
import { differences,exercise } from './checks.mjs';
import { scratchOnly } from './org.mjs';

const f={id:'deal',owner:'seller',due:'2027-01-01'};
const opp={Id:f.id,OwnerId:f.owner,Amount:12500,StageName:'Won',IsWon:true};
const task={Id:'first',WhatId:f.id,OwnerId:f.owner,Subject:'Schedule customer kickoff',Status:'Not Started',ActivityDate:f.due};
const check=(tasks,record=opp)=>differences(f,{opp:record,tasks},'Won',true,task.Id);
test('valid observation',()=>assert.deepEqual(check([task]),[]));
test('missing and duplicate task',()=>{
  for(const rows of [[],[task,task]]) assert.deepEqual(check(rows),['task-count']);
});
for(const [field,value,error] of [
  ['Id','replacement','task-identity'],['OwnerId','editor','task-assignment'],
  ['WhatId','wrong','task-assignment'],['ActivityDate','2027-01-14','task-date'],
  ['Status','Completed','task-content'],['Subject','wrong','task-content']
]) test('detects incorrect '+field,()=>assert.deepEqual(check([{...task,[field]:value}]),[error]));
test('detects wrong stage and unrelated amount mutation',()=>{
  assert.deepEqual(check([task],{...opp,Amount:0,IsWon:false}),['opportunity','stage']);
});
test('a late error cannot erase an earlier mismatch',async()=>{
  const results=[];
  const org={open:'Open',fixture:async run=>run({...f,state:async()=>({opp,tasks:[task]})})};
  await assert.rejects(exercise(org,'lightning',async()=>{throw Error('unavailable')},results));
  assert.equal(results[0].status,'fail');
});
test('refuse unsafe aliases, non-scratch, expired and mismatched targets',()=>{
  const org={alias:'lab',isScratch:true,isExpired:false,status:'Active',orgId:'one'};
  const auth={id:'one',devHubId:'hub',expirationDate:'example',accessToken:'fixture',instanceUrl:'https://example.salesforce.com'};
  scratchOnly({scratchOrgs:[org]},auth,'lab');
  for(const patch of [{isScratch:false},{isExpired:true},{orgId:'two'},{status:'Deleted'}])
    assert.throws(()=>scratchOnly({scratchOrgs:[{...org,...patch}]},auth,'lab'));
  assert.throws(()=>scratchOnly({scratchOrgs:[org]},auth,'lab & command'));
  assert.throws(()=>scratchOnly({scratchOrgs:[org]},{...auth,instanceUrl:'https://example.invalid'},'lab'));
});
