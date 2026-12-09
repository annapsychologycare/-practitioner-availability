// Operational GET-only CRM transport. Old connector retained as explicit rollback, never automatic fallback.
import {invokeTool} from '@tasklet/tools/v2';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import approved from './internal_practitioners.json';
export const CRM_DIRECT_CONNECTION='conn_qg2004ed2wwryavs61w3';
export const CRM_ROLLBACK_CONNECTION='conn_pdkvmnzjcqdeb3ha13wc';
export const CRM_CONTACT_FIELDS='id,Full_Name,First_Name,Last_Name,Account_Name,Directory_category,Education,Religions_Groups_I_have_a_strong_understanding,Clinical_Interests,Modalities,Bio,Short_Bio,Pronouns,Client_Types,Ages,Languages_I_am_fluent_in,Style_of_Therapy,Modality,Intake_Alert_Notes_Internal,Intake_Alert_Notes,Upcoming_leave_client_notice,Show_notice_from,Hide_notice_after,Fee_Schedule,Availability,Working_Days_and_Hours_185A_Greville_St,Working_Days_and_Hours_Telehealth';
export const FEE_FIELDS='id,Name,Active,Business_Hours_Fee,After_Hours_Fee,Medicare_Rebate,Fee_Notes';
const BASE='https://www.zohoapis.com.au/crm/v8';
export function completeCrmRecords(body:any,ids:string[],fields:string):any[]{
 if(!Array.isArray(body?.data)||body.info?.more_records!==false||body.info?.next_page_token)throw Error('CRM response incomplete/paginated');
 if(body.data.length!==ids.length||new Set(body.data.map((x:any)=>x.id)).size!==ids.length||!body.data.every((x:any)=>ids.includes(x.id)))throw Error('CRM missing/duplicate/unexpected IDs');
 const keys=fields.split(',').sort().join(',');
 for(const row of body.data)if(Object.keys(row).sort().join(',')!==keys)throw Error('CRM selected fields missing/unexpected');
 return body.data;
}
export async function crmDirectGet(path:string,evidenceFile?:string):Promise<any>{
 if(!/^\/(Contacts\?|Accounts\?|Fee_Schedules\?|settings\/fields\?module=(Contacts|Accounts|Fee_Schedules)$|users\?type=CurrentUser$)/.test(path))throw Error('Unapproved CRM endpoint');
 evidenceFile??=`/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work/crm-transport-private/${Date.now()}-${crypto.randomUUID()}.json`;
 if(!evidenceFile.startsWith('/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work/')||evidenceFile.includes('/deploy/')||evidenceFile.includes('/public/'))throw Error('Private CRM evidence path required');
 const args:any={url:BASE+path,method:'GET'};
 await mkdir(join(evidenceFile,'..'),{recursive:true});args.outputFile=evidenceFile;
 const startedAt=new Date().toISOString();
 const r=await invokeTool({connectionId:CRM_DIRECT_CONNECTION,toolName:'remote_http_call',args});
 if(!r.ok)throw Error(r.error);
 const response:any=await r.json();
 // File-backed response is deliberately used to avoid inline-size and wrapper ambiguity.
  await writeFile(evidenceFile+'.receipt.json',JSON.stringify({connectionId:CRM_DIRECT_CONNECTION,startedAt,finishedAt:new Date().toISOString(),...response},null,2));
  if(response.status!==200)throw Error(`CRM HTTP ${response.status}`);
  const body=JSON.parse(await readFile(evidenceFile,'utf8'));if(body.code)throw Error(`CRM ${body.code}`);return body;
}
export async function readCrmRecords(module:'Contacts'|'Accounts'|'Fee_Schedules',fields:string,ids:string[],evidenceFile?:string):Promise<any[]>{
 if(!ids.length||ids.length>100||ids.some(x=>!/^\d+$/.test(x))||fields.split(',').length>50||/(Date_of_Birth|bank|DOB)/i.test(fields))throw Error('Unsafe CRM selection');
 if(module==='Fee_Schedules'&&fields!==FEE_FIELDS)throw Error('Unapproved fee fields');
 if(module==='Contacts'&&(fields!==CRM_CONTACT_FIELDS||ids.some(id=>!approved.some(p=>p.id===id))))throw Error('Unapproved Contact selection');
 if(module==='Accounts'&&(fields!=='id,Account_Name'||ids.some(x=>x!=='50438000000218064')))throw Error('Unapproved Account selection');
 const params=new URLSearchParams({fields,ids:ids.join(','),per_page:'200',page:'1'});
 // Always file-backed: private operational evidence never enters public app paths.
 const file=evidenceFile??`/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work/crm-transport-private/${Date.now()}-${crypto.randomUUID()}-${module}.json`;
 const body=await crmDirectGet(`/${module}?${params}`,file);
 return completeCrmRecords(body,ids,fields);
}
export function serializeMedicareRebate(value:unknown):string{
 if(value===null||value==='')return '';
 if(value===undefined||!['number','string'].includes(typeof value)||!Number.isFinite(Number(value))||Number(value)<0)throw Error('Missing/invalid Medicare rebate');
 return String(value);
}
