import snapshot from '../crmWorkingHoursSnapshot.json';
export const CRM_HOURS_FIELDS=['Availability','Working_Days_and_Hours_185A_Greville_St','Working_Days_and_Hours_Telehealth'] as const;
export function projectCrmWorkingHours(record:Record<string,unknown>):string {
 const labels=['Camberwell','Greville St','Telehealth only'];
 return CRM_HOURS_FIELDS.flatMap((field,index)=>typeof record[field]==='string'&&(record[field] as string).trim()?[(record[field] as string).trim()+' — '+labels[index]]:[]).join('\n');
}
// No fallback to app/CSV working_hours, even if CRM is blank or a record is
// missing/quarantined. These are usual hours, never actual appointment openings.
export function crmWorkingHours(name:string):string {
 const row=snapshot.practitioners.find(p=>p.name===name);
 return row?.status==='verified'?row.hours:'';
}
export function crmWorkingHoursStatus(name:string):string {
 const row=snapshot.practitioners.find(p=>p.name===name);
 return row?.status||'missing';
}
export const crmHoursAsOf=snapshot.fetchedAt;
