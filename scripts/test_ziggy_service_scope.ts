import {test,expect} from 'bun:test';
import {applyServiceScope,serviceClientTypes,serviceSessionEligible} from './practitionerServiceScope';
import {suppressKristaIntake} from './practitioner_intake_pause';
import {scoreMatch} from '../apps/practitioner-availability/FindPractitioner';
import {readFileSync} from 'node:fs';
const root='/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work';
const rows=JSON.parse(readFileSync(root+'/practitioners_data.json','utf8'));
const z=rows.find((p:any)=>p.name==='Ziggy Razuki');
test('approved correction removes only couples and survives stale upload/CRM',()=>{
 const stale={...z,client_types:['Couples','Individuals','Family'],clientTypes:['Couples','Individuals','Family'],accepts_couples:true};
 const safe=applyServiceScope(stale);
 expect(safe.client_types).toEqual(['Individuals','Family']);expect(safe.clientTypes).toEqual(['Individuals','Family']);expect(safe.accepts_couples).toBe(false);
 expect(stale.accepts_couples).toBe(true);expect(serviceClientTypes(z,stale.client_types)).toEqual(['Individuals','Family']);
 expect(suppressKristaIntake(stale)).toEqual(safe);expect(serviceSessionEligible(stale,'Couples')).toBe(false);expect(serviceSessionEligible(stale,'Individual')).toBe(true);
 const filters:any={keyword:'',locations:[],gender:'',clientType:'',clientAge:'',therapistType:'',presentations:[],modalities:[],styles:[],billingTypes:[],practitionerNames:[],availabilityTypes:[],days:[],gateClientType:'Couples',gateAgeRep:30};
 expect(scoreMatch(stale,filters)).toBe(-1);expect(scoreMatch(stale,{...filters,gateClientType:'Individual'})).toBeGreaterThanOrEqual(0);
 expect(scoreMatch(stale,{...filters,gateClientType:'',clientType:'Couples'})).toBe(-1);
 for(const p of rows.filter((p:any)=>p.name!==z.name))expect(applyServiceScope(p)).toBe(p);
});
test('canonical changes isolated and all source mirrors exact',()=>{
 const before=JSON.parse(readFileSync(root+'/ziggy-individual-only-2026-12-11/practitioners_before.json','utf8'));
 for(const p of rows){const old=before.find((x:any)=>x.name===p.name);expect(p).toEqual(p.name===z.name?{...old,client_types:old.client_types.filter((x:string)=>x!=='Couples'),accepts_couples:false}:old);}
 const helper=readFileSync(root+'/scripts/practitionerServiceScope.ts','utf8');
 for(const p of ['deploy/src/practitionerServiceScope.ts','apps/practitioner-availability/utils/practitionerServiceScope.ts','deploy/src/utils/practitionerServiceScope.ts'])expect(readFileSync(root+'/'+p,'utf8')).toBe(helper);
 for(const p of ['deploy/practitioners_data.json','deploy/public/practitioners_data.json','deploy/src/practitioners_data.json','deploy/netlify/functions/practitioners-data.json'])expect(JSON.parse(readFileSync(root+'/'+p,'utf8'))).toEqual(rows);
});
