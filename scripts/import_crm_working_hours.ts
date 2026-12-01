// Local-only projection of a fresh, read-only CRM export. No network or writes
// to CRM. Usage: bun scripts/import_crm_working_hours.ts export.json output.json
// Export shape: {fetchedAt,fields,records}; records must cover approved IDs.
import {readFile,writeFile} from 'node:fs/promises';
import approved from '../src/internal_practitioners.json';
import {CRM_HOURS_FIELDS,projectCrmWorkingHours} from '../src/utils/crmWorkingHours';
export function buildCrmHoursSnapshot(data:any){
 if(!Number.isFinite(Date.parse(data.fetchedAt))||!Array.isArray(data.records)||data.records.length!==approved.length||new Set(data.records.map((r:any)=>r.id)).size!==approved.length)throw Error('Invalid/stale-format CRM snapshot or membership count');
 const age=Date.now()-Date.parse(data.fetchedAt);if(age>24*60*60*1000||age< -5*60*1000)throw Error('Fresh CRM read required: snapshot must be within 24 hours, not future dated');
 if(!CRM_HOURS_FIELDS.every(f=>data.fields?.includes(f)))throw Error('Missing requested CRM schedule fields');
 return {fetchedAt:data.fetchedAt,source:'Zoho CRM Contacts',practitioners:approved.map(p=>{
  const c=data.records.find((c:any)=>c.id===p.id);if(!c||!CRM_HOURS_FIELDS.every(f=>Object.hasOwn(c,f)))throw Error('Missing approved identity/CRM schedule fields: '+p.name);
  const verified=Object.hasOwn(c,'Directory_category')&&!c.Directory_category&&(c.Account_Name?.id==='50438000000218064'||c.id==='50438000007973001');
  return {name:p.name,status:verified?'verified':'quarantined',hours:verified?projectCrmWorkingHours(c):''};
 })};
}
if(import.meta.main){const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Explicit input and output paths required');const snapshot=buildCrmHoursSnapshot(JSON.parse(await readFile(input,'utf8')));await writeFile(output,JSON.stringify(snapshot,null,2)+'\n');console.log({practitioners:snapshot.practitioners.length,quarantined:snapshot.practitioners.filter(p=>p.status!=='verified').map(p=>p.name)});}
