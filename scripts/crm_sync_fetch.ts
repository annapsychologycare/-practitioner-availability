// Shared daily/weekly GET-only fetch. Private source snapshot, never app mutation/publication.
import {mkdir,writeFile} from 'node:fs/promises';
import {readCrmRecords,crmDirectGet,FEE_FIELDS,serializeMedicareRebate,CRM_DIRECT_CONNECTION} from './crm_read_transport';
import {INTERNAL_FIELDS,isInternalPractitioner} from './internal_practitioner_guard';
import approved from './internal_practitioners.json';
export async function fetchCrmSnapshot(dir:string){
 await mkdir(dir,{recursive:true});
 const [contacts,account,user,...metadata]=await Promise.all([
  readCrmRecords('Contacts',INTERNAL_FIELDS,approved.map(x=>x.id),dir+'/contacts.json'),
  readCrmRecords('Accounts','id,Account_Name',['50438000000218064'],dir+'/account.json'),
  crmDirectGet('/users?type=CurrentUser',dir+'/current-user.json'),
  ...['Contacts','Accounts','Fee_Schedules'].map(m=>crmDirectGet(`/settings/fields?module=${m}`,dir+`/fields-${m}.json`))
 ]);
 if(!contacts.every(isInternalPractitioner)||account[0].Account_Name!=='PsychologyCare'||!user.users?.some((u:any)=>u.email==='anna@psychologycare.com.au'))throw Error('CRM identity/membership gate');
 for(const [i,fields] of [INTERNAL_FIELDS,'id,Account_Name',FEE_FIELDS].entries()){
  const known=new Set(metadata[i].fields?.map((f:any)=>f.api_name));
  if(!fields.split(',').every(f=>known.has(f)))throw Error('CRM mapping metadata mismatch');
 }
 const ids=[...new Set(contacts.map(c=>c.Fee_Schedule?.id))] as string[];
 const fees=await readCrmRecords('Fee_Schedules',FEE_FIELDS,ids,dir+'/fees.json');
 for(const f of fees){if(f.Active!==true||['Business_Hours_Fee','After_Hours_Fee'].some(k=>f[k]===null||!Number.isFinite(Number(f[k]))))throw Error('Inactive/invalid fees');serializeMedicareRebate(f.Medicare_Rebate);}
 await writeFile(dir+'/summary.json',JSON.stringify({connectionId:CRM_DIRECT_CONNECTION,checkedAt:new Date().toISOString(),contacts:contacts.length,fieldsPerContact:INTERNAL_FIELDS.split(',').length,feeSchedules:fees.length,metadata:metadata.map(x=>x.fields.length),complete:true,privateDOBRead:false},null,2));
 return {contacts,fees};
}
if(import.meta.main){const dir=process.argv[2];if(!dir?.startsWith('/tasklet/')||/\/deploy\/|\/public\//.test(dir))throw Error('Private absolute output directory required');const x=await fetchCrmSnapshot(dir);console.log(JSON.stringify({contacts:x.contacts.length,fees:x.fees.length,output:dir}));}
