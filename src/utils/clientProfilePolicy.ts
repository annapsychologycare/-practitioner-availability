import type {ClientPreviewProfile} from './clientPagePreview';
import {crmWorkingHours,crmWorkingHoursStatus} from './crmWorkingHours';
import {appointmentModality,afterHoursApplies} from './clientServicePolicy';
// Re-project fixed test snapshots without changing option IDs, approved source
// text, actual openings, preference state or the receipt request schema.
export function applyCurrentClientPolicies(p:ClientPreviewProfile):ClientPreviewProfile {
 return {...p,hours:crmWorkingHours(p.name),attributes:{...p.attributes,telehealth:true},
  displayAttributes:p.displayAttributes.filter(a=>a!=='In-person only'),
  dataWarnings:[...p.dataWarnings.filter(w=>!/cutoffs and weekend fee policy|working hours say Monday mornings/.test(w)),...(crmWorkingHoursStatus(p.name)==='verified'?[]:['CRM usual hours missing or quarantined; stale app hours omitted.'])],
  locations:p.locations.map(loc=>({...loc,lines:loc.lines.map(line=>{
   const ah=afterHoursApplies(line.dayIndex,line.timeMinutes);
   const rate=p.feeSummary.notes.some(n=>n.startsWith('Additional'))?null:p.feeSummary.rates.length===1&&p.feeSummary.rates[0].label==='Standard fee'?p.feeSummary.rates[0]:ah===null?null:p.feeSummary.rates.find(r=>r.label===(ah?'After hours':'Business hours'));
   return {...line,modality:appointmentModality(p.name,line),fee:line.selectable&&rate?{amount:rate.fee,rebate:rate.rebate,outOfPocket:rate.outOfPocket,currency:'AUD' as const}:null};
  })})),
 };
}
