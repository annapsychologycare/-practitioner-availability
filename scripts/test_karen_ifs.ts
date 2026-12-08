import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {matchesModality,selectedCriteriaBreakdown} from '../apps/practitioner-availability/utils/selectedCriteria';
const root='/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work';
const data=JSON.parse(await readFile(`${root}/practitioners_data.json`,'utf8'));
const karen=data.find((p:any)=>p.name==='Karen Pereira York');
const informed='Internal Family Systems (IFS) / Parts Work (Informed)',certified='Internal Family Systems (IFS) / Parts Work (Level 1 Certified)';
let checks=0;const check=(actual:any,expected:any)=>{assert.deepEqual(actual,expected);checks++;};
check(matchesModality(karen.modalities,informed),true);
check(matchesModality(karen.modalities,certified),false);
check(selectedCriteriaBreakdown(karen.modalities,[certified,informed],matchesModality),{matched:[informed],notListed:[certified],total:2});
for(const v of [informed,[informed],informed.toLowerCase(),['EMDR',informed]]){
 check(matchesModality(v,certified),false);check(matchesModality(v,'IFS Certified'),false);check(matchesModality(v,'IFS Level 1'),false);check(matchesModality(v,'IFS Informed'),true);
}
check(matchesModality([certified],'Internal Family Systems (IFS) / Parts Work - Certified Level 1','Ruby Bouhadana'),true);
check(matchesModality(['IFS Level 2 Certified'],certified),false);
check(matchesModality(['Internal Family Systems (IFS)'],certified),false);
check(matchesModality([certified],informed),false);
check(matchesModality([informed,certified],certified,'Ruby Bouhadana'),true);
check(matchesModality([certified],certified,'Karen Pereira York'),false);
check(matchesModality([certified],certified,'Unreviewed Practitioner'),false);
const certifiedNames=['Dr Krista De Castella','Niloo Danaei','Brigid Blanckenberg','Ruby Bouhadana'];
for(const p of data)check(matchesModality(p.modalities,certified,p.name),certifiedNames.includes(p.name));
const actualClaims=data.filter((p:any)=>(p.modalities||[]).some((m:string)=>/internal family systems|\bifs\b/i.test(m)&&/certified/i.test(m))).map((p:any)=>p.name);
check(actualClaims.sort(),certifiedNames.sort());
check(matchesModality([informed],'Internal Family Systems (IFS)'),true);
// Compare non-IFS behavior using the exact prior comparator body.
const previous=(value:any,selected:string)=>{const entries:string[]=Array.isArray(value)?value:typeof value==='string'?value.split(/[,\n]/).map(s=>s.trim()).filter(Boolean):[];if(entries.some(m=>m.toLowerCase()===selected.toLowerCase()))return true;const key=selected.toLowerCase().replace(/^emdr.*/,'eye movement').replace(/^humanistic.*/,'humanistic').replace(/^trauma-informed.*/,'trauma').replace(/^internal family systems.*/,'internal family systems').replace(/^intensive short.term dynamic.*/,'intensive short');return key.length>15&&entries.join(' ').toLowerCase().includes(key);};
const options=[...new Set<string>(data.flatMap((p:any)=>p.modalities||[]))];
for(const p of data)for(const m of options.filter(m=>!(/internal family systems|\bifs\b/i.test(m))))check(matchesModality(p.modalities,m),previous(p.modalities,m));
const changes=data.filter((p:any)=>previous(p.modalities,certified)!==matchesModality(p.modalities,certified,p.name)).map((p:any)=>p.name);
await writeFile(`${root}/karen-ifs-2026-12-08/tests.json`,JSON.stringify({passed:true,checks,certifiedFalsePositivesRemoved:changes,karen:{informed:true,certified:false}},null,2));
console.log({passed:true,checks,certifiedFalsePositivesRemoved:changes});
