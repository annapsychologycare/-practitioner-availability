import {readFile,writeFile} from 'node:fs/promises';import vm from 'node:vm';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
import {matchesModality} from '../apps/practitioner-availability/utils/selectedCriteria';
const root='/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work',source=await readFile(`${root}/deploy/netlify/functions/match-intake.js`,'utf8');
const context:any={require:createRequire(import.meta.url),exports:{},process:{env:{}},console,__dirname:`${root}/deploy/netlify/functions`};vm.createContext(context);vm.runInContext(source+'\nthis.extract=extractSummary;this.score=scorePractitioner;this.ifs=matchesIFSRequest;',context);
const data=JSON.parse(await readFile(`${root}/practitioners_data.json`,'utf8')),allowed=['Dr Krista De Castella','Niloo Danaei','Brigid Blanckenberg','Ruby Bouhadana'];let checks=0;const check=(a:any,b:any)=>{assert.deepEqual(a,b);checks++;};
for(const [text,expected] of [['Seeking IFS certified','IFS certified'],['Seeking certified IFS','IFS certified'],['Seeking IFS Level 1 Certified','IFS level 1 certified'],['Seeking IFS-informed','IFS informed'],['Seeking internal family systems','IFS']]){
 const summary=context.extract(text,text.toLowerCase());check(summary.modality_preference,expected);
 for(const p of data){const match=context.score(p,summary,text.toLowerCase());if(expected.includes('certified'))check(match.score>-1000,allowed.includes(p.name));if(expected==='IFS')check(match.reasons.some((r:string)=>/certif/i.test(r)),false);}
}
const karen=data.find((p:any)=>p.name==='Karen Pereira York');
check(context.ifs(karen,'IFS certified'),false);check(context.ifs(karen,'IFS informed'),true);check(context.ifs(karen,'IFS level 1'),false);
for(const all of [true,false]){const selected=['Internal Family Systems (IFS) / Parts Work (Level 1 Certified)'];check(all?selected.every(s=>matchesModality(karen.modalities,s,karen.name)):selected.some(s=>matchesModality(karen.modalities,s,karen.name)),false);}
check(matchesModality(['Schema Therapy'],'Schema Therapy Certified','Karen Pereira York'),false);
check(matchesModality(['Schema Therapy - Informed'],'Schema Therapy Certified','Karen Pereira York'),false);
check(matchesModality(['Schema Therapy - Informed'],'Schema Therapy','Karen Pereira York'),false);
// Full local endpoint without AI/network; existing active/intake restrictions remain.
const response=await context.exports.handler({httpMethod:'POST',body:JSON.stringify({text:'Seeking IFS certified'})});check(response.statusCode,200);const body=JSON.parse(response.body);for(const p of body.matches)check(allowed.includes(p.name),true);check(body.matches.some((p:any)=>p.name==='Dr Krista De Castella'),false);
await writeFile(`${root}/karen-ifs-2026-12-08/intake-tests.json`,JSON.stringify({passed:true,checks,certifiedEndpointMatches:body.matches.map((p:any)=>p.name),scope:'IFS qualifiers preserved in parser and enforced in scorer. Generic schema remains unqualified; schema certification not supported.'},null,2));console.log({checks,matches:body.matches.map((p:any)=>p.name)});
