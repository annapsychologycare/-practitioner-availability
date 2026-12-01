import {appointmentModality} from '../../src/utils/clientServicePolicy';
import {externalTestFixture} from './client-external-test-fixture';
import type {PreferenceState} from '../../src/utils/clientPreferenceState';

const keys=new Set(externalTestFixture.profiles.map(p=>p.key));
const supports={times:"Alternative appointment times",choosing:"Help choosing a practitioner",alternatives:"Alternative practitioner recommendations",phone:"Phone call to discuss options"};
const fields=['selected','slots','differentTime','waitlist','questions','ranked','support','contact','callback','days','timeOfDay','location','message'];
function object(value:unknown):asserts value is Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype)throw Error('Invalid request');}
function allowed(value:Record<string,unknown>,names:string[]){if(Object.keys(value).some(k=>!names.includes(k)))throw Error('Invalid request');}
function text(value:unknown,max:number):asserts value is string{if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw Error('Invalid request');}
function list(value:unknown,valid:Set<string>,max:number):asserts value is string[]{if(!Array.isArray(value)||value.length>max||value.some(v=>typeof v!=='string'||!valid.has(v))||new Set(value).size!==value.length)throw Error('Invalid request');}

// Validate the entire wire state, including stale fields, then produce a fresh
// active-only copy. Names, appointment labels and locations are never accepted.
export function validatePreferences(value:unknown):PreferenceState{
 object(value);allowed(value,fields);if(fields.some(k=>!Object.hasOwn(value,k)))throw Error('Invalid request');
 list(value.selected,keys,keys.size);list(value.support,new Set(Object.keys(supports)),4);
 if(typeof value.ranked!=='boolean')throw Error('Invalid request');
 for(const name of ['slots','differentTime','waitlist','questions']){object(value[name]);allowed(value[name] as Record<string,unknown>,[...keys]);}
 for(const [key,slots] of Object.entries(value.slots as Record<string,unknown>)){
  const p=externalTestFixture.profiles.find(p=>p.key===key)!;
  const valid=new Set(p.locations.flatMap(l=>l.lines).filter(l=>l.selectable).map(l=>l.id));list(slots,valid,valid.size);
 }
 for(const v of Object.values(value.differentTime as Record<string,unknown>))if(typeof v!=='boolean')throw Error('Invalid request');
 for(const v of Object.values(value.questions as Record<string,unknown>))text(v,1500);
 for(const v of Object.values(value.waitlist as Record<string,unknown>)){object(v);allowed(v,['days','times']);text(v.days,300);text(v.times,300);}
 for(const name of ['contact','callback','days','timeOfDay','location','message'])text(value[name],name==='message'?2000:name==='contact'?60:300);
 const input=value as unknown as PreferenceState;
 const clean:PreferenceState={selected:[...input.selected],slots:{},differentTime:{},waitlist:{},questions:{},ranked:input.ranked,support:[...input.support],contact:'',callback:'',days:'',timeOfDay:'',location:'',message:input.message.trim()};
 for(const key of input.selected){clean.slots[key]=[...(input.slots[key]||[])];clean.differentTime[key]=input.differentTime[key]===true;if(clean.differentTime[key])clean.waitlist[key]={days:(input.waitlist[key]?.days||'').trim(),times:(input.waitlist[key]?.times||'').trim()};}
 for(const [key,q] of Object.entries(input.questions))if(q.trim())clean.questions[key]=q.trim(); // Question-only is intentional, even when not selected.
 if(input.support.includes('phone')){clean.contact=input.contact.trim();clean.callback=input.callback.trim();}
 if(input.support.includes('times')){clean.days=input.days.trim();clean.timeOfDay=input.timeOfDay.trim();clean.location=input.location.trim();}
 if(!clean.selected.length&&!clean.support.length&&!clean.message&&!Object.keys(clean.questions).length)throw Error('Empty request');
 return clean;
}
export function receiptText(state:PreferenceState,requestId:string,submittedAt:string){
 const lines=['ANNA TEST — FICTIONAL PREFERENCES ONLY','No booking, reservation or waitlist entry has been created.',`Request ID: ${requestId}`,`Submitted at: ${submittedAt}`,`Snapshot: ${externalTestFixture.snapshotLabel}`,'','Practitioner preferences:',state.ranked?'Ranked in preference order':'No particular preference between selected practitioners'];
 if(!state.selected.length)lines.push('No practitioner selected.');
 state.selected.forEach((key,index)=>{
  const p=externalTestFixture.profiles.find(p=>p.key===key)!;
  lines.push('',`${state.ranked?`${index+1}. `:'• '}${p.name}`);
  const slots=p.locations.flatMap(l=>l.lines).filter(l=>state.slots[key]?.includes(l.id));
  for(const slot of slots)lines.push(`Appointment preference: ${slot.day}, ${slot.time}; ${slot.frequency}; from ${slot.commencementLabel}; ${slot.location}; ${appointmentModality(p.name,slot)}`);
  if(!slots.length)lines.push('No appointment time chosen.');
  if(state.differentTime[key]){lines.push('Different days/times requested — fictional waitlist preferences only.');const w=state.waitlist[key];if(w?.days)lines.push(`Preferred days: ${w.days}`);if(w?.times)lines.push(`Preferred times: ${w.times}`);}
 });
 if(Object.keys(state.questions).length){lines.push('','Practitioner questions (not additional selections):');for(const p of externalTestFixture.profiles)if(state.questions[p.key])lines.push(`${p.name}:\n${state.questions[p.key]}`);}
 if(state.support.length){lines.push('','Additional assistance:');for(const key of state.support)lines.push(`• ${supports[key as keyof typeof supports]}`);}
 for(const [label,value] of [['Preferred contact number',state.contact],['Suitable callback days/times',state.callback],['Preferred days',state.days],['Preferred times',state.timeOfDay],['Preferred clinic/telehealth',state.location],['Additional message',state.message]])if(value)lines.push('',`${label}:\n${value}`);
 lines.push('','Test email only. Availability is not live. No appointment is confirmed.');
 return lines.join('\n');
}
