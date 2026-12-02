import approved from './josh_telehealth_restriction.json';
/** Explicit finite app policy, not a fallback for unrelated CRM notes. */
export function preserveJoshTelehealthRestriction<T extends {alert:string;client_note:string}>(name:string,notes:T,now=new Date()):T {
 if(!/^(Joshua|Josh) Kugel$/.test(name.replace(/^(Dr|Mr|Ms|Mrs)\.?\s+/i,'').trim()))return notes;
 const date=now.toLocaleDateString('en-CA',{timeZone:'Australia/Melbourne'});
 const without=(value:string,known:string)=>value.split('\n\n').filter(p=>p.trim()!==known.trim()).join('\n\n').trim();
 if(date>approved.through)return {...notes,client_note:without(notes.client_note,approved.client_note),alert:without(notes.alert,approved.alert)};
 if(date<approved.from)return notes;
 const include=(value:string,known:string)=>value.includes(known)?value:[known,value].filter(Boolean).join('\n\n');
 return {...notes,client_note:include(notes.client_note,approved.client_note),alert:include(notes.alert,approved.alert)};
}
