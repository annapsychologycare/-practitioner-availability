import {test,expect} from 'bun:test';
import approved from './josh_telehealth_restriction.json';
import {preserveJoshTelehealthRestriction as protect} from './josh_telehealth_restriction';
import {mapCrmNotes} from './crm_alerts';
const at=(s:string)=>new Date(s);
test('exact published restriction survives CRM blank through Melbourne 5 December inclusive',()=>{
 for(const date of ['2026-10-29T13:00:00Z','2026-12-01T22:10:44Z','2026-12-05T12:59:59Z']){
  const n=protect(approved.name,{alert:'',client_note:''},at(date));
  expect(n.alert).toBe(approved.alert);expect(n.client_note).toBe(approved.client_note);
 }
});
test('expiry follows Melbourne midnight; unrelated fresh notes survive and known expired text is removed',()=>{
 const unrelated={alert:'Fresh internal instructions',client_note:'Fresh client information'};
 expect(protect(approved.name,unrelated,at('2026-12-05T13:00:00Z'))).toEqual(unrelated);
 const combined=protect(approved.name,unrelated,at('2026-12-04T00:00:00Z'));
 expect(combined.alert).toContain(unrelated.alert);expect(combined.client_note).toContain(unrelated.client_note);
 expect(protect(approved.name,combined,at('2026-12-05T13:00:00Z'))).toEqual(unrelated);
 expect(protect(approved.name,{alert:approved.alert,client_note:approved.client_note},at('2026-12-06T00:00:00Z'))).toEqual({alert:'',client_note:''});
});
test('no duplicate restriction and no preservation of unrelated cleared notes or other practitioners',()=>{
 const note={alert:approved.alert,client_note:approved.client_note};
 expect(protect(approved.name,note,at('2026-12-02T00:00:00Z'))).toEqual(note);
 expect(protect('Other Practitioner',{alert:'',client_note:''},at('2026-12-02T00:00:00Z'))).toEqual({alert:'',client_note:''});
 expect(protect(approved.name,{alert:'',client_note:''},at('2026-10-29T12:59:59Z'))).toEqual({alert:'',client_note:''});
});
test('canonical CRM mapping invokes finite policy without affecting leave mapping or general blank clears',()=>{
 const crm={Full_Name:approved.name,Intake_Alert_Notes:'',Intake_Alert_Notes_Internal:'',Upcoming_leave_client_notice:null,Show_notice_from:null,Hide_notice_after:null};
 expect(mapCrmNotes(crm,at('2026-12-02T00:00:00Z')).client_note).toBe(approved.client_note);
 expect(mapCrmNotes({...crm,Full_Name:'Josh Kugel'},at('2026-12-02T00:00:00Z')).client_note).toBe(approved.client_note);
 expect(mapCrmNotes({...crm,Full_Name:'Mr. Joshua Kugel'},at('2026-12-02T00:00:00Z')).client_note).toBe(approved.client_note);
 expect(mapCrmNotes({...crm,Full_Name:'Other Practitioner'},at('2026-12-02T00:00:00Z')).client_note).toBe('');
 expect(mapCrmNotes(crm,at('2026-12-05T13:00:00Z')).client_note).toBe('');
});
