import { Org } from '@salesforce/core';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

export function cli(args, {allowTestFailure=false}={}) {
  if (args.some(a => !/^[a-zA-Z0-9_./:-]+$/.test(a))) throw Error('Invalid CLI argument');
  const win = process.platform === 'win32';
  try {
    const result = JSON.parse(execFileSync(win ? 'cmd.exe' : 'sf',
      [...(win ? ['/d','/c','sf.cmd'] : []), ...args, '--json'],
      { encoding:'utf8', stdio:['ignore','pipe','pipe'], timeout: 420000, maxBuffer: 16*1024*1024 }));
    if (result.status !== 0) throw Error();
    return result.result;
  } catch (error) {
    if (allowTestFailure && error.status === 100) {
      try {
        const json = JSON.parse(error.stdout);
        if ([0,100].includes(json.status) && json.result) return json.result;
      } catch { /* Never echo CLI output or authentication material. */ }
    }
    throw Error('Salesforce CLI command failed. Check authentication, deployment and CLI version.');
  }
}

export function scratchOnly(list, details, alias) {
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(alias)) throw Error('Expected a scratch org alias');
  const target = list.scratchOrgs?.find(o => o.alias === alias);
  if (!target || target.isScratch !== true || target.isExpired !== false ||
      target.status !== 'Active' || !target.orgId || target.orgId !== details.id ||
      !details.devHubId || !details.expirationDate || !details.accessToken ||
      !/^https:\/\/[a-z0-9.-]+\.salesforce\.com$/i.test(details.instanceUrl))
    throw Error('Refusing target. An active scratch org with matching CLI identity is required.');
}

export async function connect(alias) {
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(alias)) throw Error('Pass a named scratch alias');
  const list = cli(['org','list']);
  const auth = cli(['org','display','-o',alias]);
  scratchOnly(list,auth,alias);
  const session = await Org.create({aliasOrUsername:alias});
  const conn = session.getConnection();
  if (session.getOrgId() !== auth.id || conn.instanceUrl !== auth.instanceUrl) throw Error('Wrong org');
  await conn.query('SELECT Id FROM Organization');
  async function request(path, method='GET', body) {
    const response = await fetch(auth.instanceUrl + '/services/data/v67.0/' + path, {
      method, redirect:'error', signal:AbortSignal.timeout(30000),
      headers:{Authorization:'Bearer ' + conn.accessToken, 'Content-Type':'application/json'},
      body: body && JSON.stringify(body)
    });
    if (!response.ok) {
      const failure = await response.json().catch(()=>[]);
      const code = failure[0]?.errorCode;
      throw Error('Salesforce '+method+' HTTP '+response.status+' '+(/^[A-Z_]+$/.test(code) ? code : 'unknown'));
    }
    return response.status === 204 ? null : response.json();
  }
  async function query(soql) {
    const data = await request('query?q='+encodeURIComponent(soql));
    if (!data.done) throw Error('Unexpected pagination. Check fixture isolation.');
    return data.records;
  }
  const [org] = await query('SELECT Id FROM Organization');
  if (org.Id !== auth.id) throw Error('Org identity mismatch');
  const stages = await query('SELECT MasterLabel, IsClosed, IsWon FROM OpportunityStage WHERE IsActive = true ORDER BY SortOrder');
  const open = stages.find(s=>!s.IsClosed)?.MasterLabel;
  const won = stages.find(s=>s.IsWon)?.MasterLabel;
  const lost = stages.find(s=>s.IsClosed && !s.IsWon)?.MasterLabel;
  if (!open || !won || !lost) throw Error('Requires open, won and lost stages');
  const identity = await fetch(auth.instanceUrl+'/services/oauth2/userinfo', {
    headers:{ Authorization:'Bearer '+conn.accessToken },redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if (!identity.ok) throw Error('Could not resolve current user');
  const me = await identity.json();
  if (!/^[a-zA-Z0-9]{18}$/.test(me.user_id)) throw Error('Invalid current user');
  const [user] = await query("SELECT TimeZoneSidKey FROM User WHERE Id='"+me.user_id+"'");
  function dayAfter(offset) {
    const parts = new Intl.DateTimeFormat('en-CA',{timeZone:user.TimeZoneSidKey,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const {year,month,day} = Object.fromEntries(parts.map(p=>[p.type,p.value]));
    return new Date(Date.UTC(+year,+month-1,+day+offset)).toISOString().slice(0,10);
  }
  async function fixture(run) {
    const name = 'AVH-'+randomUUID();
    const row = await request('sobjects/Opportunity','POST',{Name:name,StageName:open,CloseDate:dayAfter(14),Amount:12500});
    if (!row.success || !/^[a-zA-Z0-9]{18}$/.test(row.id)) throw Error('Fixture creation failed');
    const id = row.id;
    const path = 'sobjects/Opportunity/'+id;
    const state = async () => {
      const [opp] = await query("SELECT Id,OwnerId,StageName,IsWon,Amount FROM Opportunity WHERE Id='"+id+"'");
      const tasks = await query("SELECT Id,WhatId,OwnerId,Subject,ActivityDate,Status FROM Task WHERE WhatId='"+id+"'");
      return {opp,tasks};
    };
    try {
      const duplicate = () => request('sobjects/Task','POST',{WhatId:id,Subject:'Schedule customer kickoff',ActivityDate:dayAfter(1),Status:'Not Started'});
      return await run({id,name,state,duplicate,update:body=>request(path,'PATCH',body),owner:me.user_id,due:dayAfter(1)});
    } finally {
      await request(path,'DELETE');
      const remaining = await state();
      if (remaining.opp || remaining.tasks.length) throw Error('Fixture cleanup incomplete');
    }
  }
  return {fixture,open,won,lost, login:async () => {
    const target = await session.getFrontDoorUrl();
    if (new URL(target).origin !== auth.instanceUrl) throw Error('Unexpected browser login origin');
    return target;
  }};
}
