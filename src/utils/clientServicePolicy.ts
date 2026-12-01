// Anna-confirmed practice rules, 1 December 2026. Display/fee projection only;
// never creates appointment availability, bookings or reservations.
export const AFTER_HOURS_RULE='After-hours fees apply to appointments commencing at 5:00 pm or later and to all Saturday appointments.';
export function afterHoursApplies(dayIndex:number|null,timeMinutes:number|null):boolean|null {
 if(dayIndex===null||timeMinutes===null)return null;
 if(dayIndex===5||timeMinutes>=17*60)return true;
 // Saturday approval is not an all-weekend/Sunday approval.
 return dayIndex===6?null:false;
}
type ModalityLine={location:string;text?:string;commencement?:string|null};
// Reviewed individual restrictions already present in approved source notes.
// Only modality/date facts are projected, never raw staff notes or reasons.
const individualRestrictions:Record<string,{from:string;through?:string;description:string}>={
 'Kiira Gavralas':{from:'2026-01-01',through:'2026-12-31',description:'Telehealth only through 31 December 2026. In-person commencement from mid-January 2027 must be confirmed by intake.'},
 'Chiara Killey':{from:'2026-06-01',description:'Telehealth only under current individual arrangements; intake will confirm any change.'},
 'Ricki Knoetze':{from:'2027-01-01',description:'Telehealth only from 1 January 2027.'},
 'Joshua Kugel':{from:'2026-10-30',through:'2026-12-05',description:'Telehealth only from 30 October to 5 December 2026; in-person sessions resume after this period.'},
 'Poorna Selvaraja':{from:'2026-11-17',through:'2026-12-09',description:'Telehealth only from 17 November to 9 December 2026. In-person sessions resume 12 January 2027, after leave.'},
};
export function appointmentModality(name:string,line:ModalityLine):string {
 if(/\b(?:telehealth|online)\b/i.test(line.location)||/\b(?:telehealth|online)[ -]+only\b/i.test(line.text||''))return 'Telehealth only';
 const restriction=individualRestrictions[name];
 // Include the reviewed dated restriction for a recurring option rather than
 // pretending its first occurrence determines every future session's modality.
 if(restriction){
  if(name==='Chiara Killey')return restriction.description;
  if(name==='Kiira Gavralas')return restriction.description+' Until intake confirms an in-person start, please treat this option as telehealth only.';
  if(name==='Ricki Knoetze')return restriction.description+' Before this date, in person at the listed clinic or telehealth, subject to confirmation.';
  return restriction.description+' Outside the restricted period and leave, in person at the listed clinic or telehealth, subject to confirmation.';
 }
 return 'In person at the listed clinic or telehealth';
}
