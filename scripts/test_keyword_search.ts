import {readFile,writeFile,copyFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {transform} from '/tmp/prac-vite-build/node_modules/esbuild/lib/main.js';
import {matchesKeyword,parseKeywords,keywordBreakdown,buildKeywordSuggestions,suggestKeywords,keywordKey} from '../apps/practitioner-availability/utils/keywordSearch';
import {matchesModality,matchesPresentation,IFS_CERTIFIED_PRACTITIONERS} from '../apps/practitioner-availability/utils/selectedCriteria';
import {hasAfterHoursAvailability} from '../apps/practitioner-availability/utils/afterHours';
import {KRISTA_NAME} from '../apps/practitioner-availability/utils/kristaMatching';
import {buildEmailHtml} from '../apps/practitioner-availability/utils/emailBuilder';
import {CANONICAL_PRESENTATIONS,CANONICAL_MODALITIES} from '../apps/practitioner-availability/constants';
const root='/tasklet/threads/a_cwa98xzh47ey9rcvmmh4/work',dir=`${root}/keyword-chips-2026-12-08`;
const ps=JSON.parse(await readFile(`${root}/practitioners_data.json`,'utf8'));
let checks=0;const check=(a:any,b:any,label='')=>{assert.deepEqual(a,b,label);checks++;};
const karen=ps.find((p:any)=>p.name==='Karen Pereira York');
check(parseKeywords(' ADHD , childhood trauma, ADHD, ,IFS Certified'),['ADHD','childhood trauma','IFS Certified']);
check(parseKeywords('IFS Informed, Internal Family Systems (IFS) / Parts Work (Informed)').length,1);
check(keywordKey('IFS Level 1 Certified')===keywordKey('IFS Level 2 Certified'),false);
for(const p of ps){
 check(matchesKeyword(p,'IFS Certified'),IFS_CERTIFIED_PRACTITIONERS.includes(p.name));
 check(matchesKeyword(p,'IFS'),matchesModality(p.modalities,'IFS',p.name));
 check(matchesKeyword(p,'IFS Informed'),matchesModality(p.modalities,'IFS Informed',p.name));
 check(matchesKeyword(p,'IFS Certified imaginary'),false);
 check(matchesKeyword(p,p.name),true);
 check(matchesKeyword({...p,alert:'unique-private-marker',client_note:'unique-client-marker',bio:'unique-bio-marker'},'unique-private-marker'),false);
 check(matchesKeyword({...p,alert:'unique-private-marker',client_note:'unique-client-marker',bio:'unique-bio-marker'},'unique-client-marker'),false);
 check(matchesKeyword({...p,alert:'unique-private-marker',client_note:'unique-client-marker',bio:'unique-bio-marker'},'unique-bio-marker'),false);
}
check(matchesKeyword(karen,'IFS Certified'),false);
check(matchesKeyword({name:'Example',modalities:['Schema Informed (not ISST - certified Schema Therapist)']},'Schema Certified'),false);
check(matchesKeyword({name:'Example',modalities:['Schema Informed (not ISST - certified Schema Therapist)']},'Schema Informed (not ISST - certified Schema Therapist)'),true);
check(matchesKeyword({name:'Example',presentations:['Trauma - Childhood']},'childhood trauma'),true);
check(matchesKeyword({name:'Example',presentations:['ADHD','Trauma - Childhood']},'ADHD childhood trauma'),false);
check(matchesKeyword({name:'Example',presentations:['ADHD','Anxiety']},'ADHD'),true);
const options=buildKeywordSuggestions(ps,[...CANONICAL_PRESENTATIONS,...CANONICAL_MODALITIES]);
check(new Set(options.map(keywordKey)).size,options.length);
check(suggestKeywords(options,'IFS certified',[]).length>0,true);
check(suggestKeywords(options,'ADHD',[]).length>0,true);
check(suggestKeywords(options,'childhood trauma',[]).length>0,true);
check(buildKeywordSuggestions([],['EMDR','Eye Movement Desensitisation and Reprocessing (EMDR)']).length,1);
check(suggestKeywords(options,'IFS certified',['Internal Family Systems (IFS) / Parts Work (Level 1 Certified)']).length,0);
async function scorer(source:string){const start=source.indexOf('export function scoreMatch('),end=source.indexOf('\ninterface CardProps',start);const code=(await transform(source.slice(start,end).replace('export function','function'),{loader:'ts'})).code;return new Function('keywordBreakdown','matchesModality','matchesPresentation','hasAfterHoursAvailability','KRISTA_NAME',`${code};return scoreMatch`)(keywordBreakdown,matchesModality,matchesPresentation,hasAfterHoursAvailability,KRISTA_NAME);}
const current=await scorer(await readFile(`${root}/apps/practitioner-availability/FindPractitioner.tsx`,'utf8'));
const previous=await scorer(await readFile(`${dir}/backup/apps/practitioner-availability/FindPractitioner.tsx`,'utf8'));
const base={keyword:'',keywordMatchAll:true,locations:[],locationMatchAll:false,gender:'',clientType:'',therapistType:'',afterHours:false,hasAvailability:false,includeMonthly:false,presentations:[],presentationsMatchAll:false,modalities:[],modalitiesMatchAll:false,styles:[],stylesMatchAll:false,billingTypes:[],clientAge:'',practitionerNames:[],availabilityTypes:[],days:[],daysMatchAll:false,gateClientType:'',gateAgeRep:null,gateExcludeFemaleOnly:false};
const variants=[{}, {hasAvailability:true}, {gender:'Male'}, {gateClientType:'Individual',gateAgeRep:18}, ...CANONICAL_MODALITIES.map(m=>({modalities:[m]})), ...CANONICAL_PRESENTATIONS.map(p=>({presentations:[p]}))];
for(const p of ps)for(const variant of variants)check(current(p,{...base,...variant}),previous(p,{...base,...variant}),'Empty keyword structured filters unchanged '+p.name);
for(const p of ps){
 const terms=['ADHD','childhood trauma'];
 for(const all of [true,false])check(current(p,{...base,keyword:terms.join(', '),keywordMatchAll:all})>=0,all?terms.every(t=>matchesKeyword(p,t)):terms.some(t=>matchesKeyword(p,t)));
 check(current(p,{...base,keyword:'IFS Certified'})>=0,IFS_CERTIFIED_PRACTITIONERS.includes(p.name));
 check(current(p,{...base,keyword:'IFS Certified',gender:'Male'})>=0,IFS_CERTIFIED_PRACTITIONERS.includes(p.name)&&p.gender?.toLowerCase()==='male');
}
const synthetic={...karen,presentations:['ADHD'],modalities:['Internal Family Systems (IFS) / Parts Work (Informed)']};
check(current(synthetic,{...base,keyword:'ADHD, IFS Certified',keywordMatchAll:true}),-1);
check(current(synthetic,{...base,keyword:'ADHD, IFS Certified',keywordMatchAll:false})>=0,true);
check(keywordBreakdown(synthetic,'ADHD, IFS Certified'),{matched:['ADHD'],notListed:['IFS Certified'],total:2});
const html=buildEmailHtml('Client','','Anna',[{...karen,availabilityLocations:karen.locations}],undefined,false,{},new Date('2026-12-08T07:00:00Z'));
check(html.includes('Keywords matched'),false);check(html.includes('data-keyword-breakdown'),false);check(html.includes('unique-private-marker'),false);
await writeFile(`${dir}/tests.json`,JSON.stringify({checks,profiles:ps.length,suggestions:options.length,passed:true,certifiedNames:ps.filter((p:any)=>matchesKeyword(p,'IFS Certified')).map((p:any)=>p.name),scope:'No-keyword structured behavior unchanged; keyword phrase All/Any, tiers, dedup and excluded note/bio fields tested'},null,2));
console.log({checks,passed:true,suggestions:options.length});
