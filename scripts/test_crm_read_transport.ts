import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {completeCrmRecords,readCrmRecords,serializeMedicareRebate,CRM_CONTACT_FIELDS,FEE_FIELDS} from './crm_read_transport';
import {INTERNAL_FIELDS,isInternalPractitioner,assertInternalAppMembership} from './internal_practitioner_guard';
import {mapCrmNotes} from './crm_alerts';
import {applyCrmWorkingHours} from './crm_working_hours';
import approved from './internal_practitioners.json';
const root='/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work',dir=root+'/crm-direct-2026-12-10/sources';
const json=async(p:string)=>JSON.parse(await readFile(p,'utf8'));
let checks=0;const ok=(fn:()=>void)=>{fn();checks++;};
const contacts=(await json(dir+'/contacts.json')).data,fees=(await json(dir+'/fees.json')).data,data=await json(root+'/practitioners_data.json');
ok(()=>assert.equal(INTERNAL_FIELDS,CRM_CONTACT_FIELDS));ok(()=>assertInternalAppMembership(data));
ok(()=>assert.equal(contacts.length,25));ok(()=>assert.equal(fees.length,5));
for(const x of [null,'',0,101.55,'149.05'])ok(()=>assert.equal(serializeMedicareRebate(x),x===null?'':String(x)));
for(const x of [undefined,'null',NaN,-1,{},true])ok(()=>assert.throws(()=>serializeMedicareRebate(x)));
for(const mutation of [
 {data:contacts,info:{more_records:true}},
 {data:contacts,info:{more_records:false,next_page_token:'next'}},
 {data:contacts.slice(1),info:{more_records:false}},
 {data:contacts.map((c:any,i:number)=>i?c:({...c,id:contacts[1].id})),info:{more_records:false}},
 {data:contacts.map((c:any,i:number)=>i?c:({...c,Date_of_Birth:'PROHIBITED_SENTINEL'})),info:{more_records:false}}
])ok(()=>assert.throws(()=>completeCrmRecords(mutation,approved.map(p=>p.id),INTERNAL_FIELDS)));
await assert.rejects(readCrmRecords('Contacts',INTERNAL_FIELDS,['50438000001524133']));checks++;
await assert.rejects(readCrmRecords('Contacts','id,Date_of_Birth',[approved[0].id]));checks++;
await assert.rejects(readCrmRecords('Accounts','id,Account_Name',['1']));checks++;
for(const c of contacts){
 ok(()=>assert(isInternalPractitioner(c)));ok(()=>assert(!isInternalPractitioner({...c,Directory_category:'External provider'})));
 const p=data.find((p:any)=>p.name===approved.find(a=>a.id===c.id)?.name);assert(p);
 for(const [field,value] of Object.entries(mapCrmNotes(c)))ok(()=>assert.equal(p[field]??'',value));
 const blank={...c,Intake_Alert_Notes_Internal:null,Intake_Alert_Notes:null,Upcoming_leave_client_notice:null,Show_notice_from:null,Hide_notice_after:null};
 ok(()=>assert.equal(mapCrmNotes(blank).alert,''));
 if(!p.name.includes('Joshua'))ok(()=>assert.equal(mapCrmNotes(blank).client_note,''));
 const f=fees.find((f:any)=>f.id===c.Fee_Schedule.id);ok(()=>assert(f?.Active));
 ok(()=>assert.equal(p.medicare_rebate,serializeMedicareRebate(f.Medicare_Rebate)));
}
const clone=structuredClone(data);applyCrmWorkingHours(clone,contacts);ok(()=>assert.deepEqual(clone,data));
const report=await json(dir+'/full-reconciliation.private.json');ok(()=>assert.deepEqual(report.changes,[]));
// Independent fresh-main baseline preservation. Transport/helper/workflow changes alone are permitted.
const baseline=await json(root+'/daily-refresh-2026-12-10-resumed/baseline.json');
const changed:any[]=[],protectedRows=baseline.rows.filter((r:any)=>!/internal_practitioner_guard|crm_read_transport|crm_sync_fetch|apply_crm_sync_2026-11-08|zoho_sync_workflow|daily_availability_import/.test(r.repoPath));
for(const row of protectedRows){const bytes=await readFile(row.localPath);const sha=createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');if(sha!==row.sha)changed.push(row.repoPath);}
ok(()=>assert.deepEqual(changed,[]));
for(const target of ['deploy/src','deploy/scripts'])for(const f of ['internal_practitioner_guard.ts','crm_read_transport.ts']){
 const a=await readFile(root+'/'+target+'/'+f,'utf8'),b=await readFile(root+'/scripts/'+f,'utf8');ok(()=>assert.equal(a,b));
}
await writeFile(root+'/crm-direct-2026-12-10/transport-tests.json',JSON.stringify({checks,passed:true,profileDeltas:report.changes.length,protectedBaselineFiles:protectedRows.length,baselineUnchanged:true},null,2));
console.log(JSON.stringify({checks,passed:true,profileDeltas:report.changes.length,protectedBaselineFiles:protectedRows.length}));
