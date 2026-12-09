import {addCalendarDays, availabilityHorizon, melbourneDate} from './availabilityHorizon';
export type Choice = {id: number; name: string};
export type FreeInterval = {start: string; end: string};
export type FreeSearch = {practitionerId: number; locationId: number; from: string; to: string};
export type FreeResult = FreeSearch & {intervals: FreeInterval[]; checkedAt: string};
export const FREE_TIME_WARNING = 'Live diary free-time intervals only — not appointment slots, recurring openings, cancellation evidence, new-client approval or room confirmation. Check practitioner notes, intake holds, leave, suitability and Zanda before offering a time. No booking is made.';
const aliases: Record<string,string> = {'christine deftereos':'dr christine deftereos','maddie brygel':'dr maddie brygel','krista de castella':'dr krista de castella','david spektor':'dr david spektor','niloofar danaei':'niloo danaei','josh kugel':'joshua kugel'};
const normal=(s:string)=>s.trim().toLowerCase().replace(/^dr\. /,'dr ').replace(/\s+/g,' ');
export function reviewedName(s:string) {const n=normal(s);return aliases[n]??n;}
export function dateRange(days=7, now=new Date()) {const from=addCalendarDays(melbourneDate(now),1);return {from,to:addCalendarDays(from,days-1)};}
function validDay(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
export function validateSearch(input: FreeSearch, now=new Date()): FreeSearch {
 if(!Number.isSafeInteger(input.practitionerId)||input.practitionerId<1||!Number.isSafeInteger(input.locationId)||input.locationId<1)throw Error('Choose one practitioner and one location.');
 const {from,to}=input,h=availabilityHorizon(now);
 if(!validDay(from)||!validDay(to)||from<=h.today||to<from||to>h.to.slice(0,10)||(Date.parse(to)-Date.parse(from))/86400000>=31)throw Error('Use tomorrow onward in Melbourne, no more than 31 inclusive days, within the current availability horizon.');
 return {practitionerId:input.practitionerId,locationId:input.locationId,from,to};
}
export function availabilityPath(search: FreeSearch) {const q=validateSearch(search);return '/api/v1/practitioner-availability?'+new URLSearchParams({practitionerIds:String(q.practitionerId),locationIds:String(q.locationId),dateFrom:q.from+'T00:00:00',dateTo:q.to+'T23:59:59'});}
/** Tasklet bridge auto-parses JSON. HTTP connection may still wrap body/status. */
export function unwrapZanda(raw: any): any {
 let x=raw;
 for(let i=0;i<5;i++){
  if(typeof x==='string'){try{x=JSON.parse(x);continue}catch{throw Error('Unexpected Zanda response.');}}
  if(Array.isArray(x)&&x.length===1&&x[0]?.type==='text'){x=x[0].text;continue;}
  if(x?.ok===false||Number(x?.status)>=400||Number(x?.statusCode)>=400)throw Error('Zanda request failed. Please try again later.');
  if(x&&typeof x==='object'&&'body' in x){x=x.body;continue;}
  return x;
 }
 throw Error('Unexpected Zanda response.');
}
export function choicesFromPages(practitioners: any[], locations: any[], reviewed: string[]) {
 const names=new Map(reviewed.map(n=>[normal(n),n]));
 const p=practitioners.filter(x=>x.isActive===true&&names.has(reviewedName(x.displayName??''))).map(x=>({id:x.id,name:names.get(reviewedName(x.displayName))!}));
 if(new Set(p.map(x=>x.name)).size!==p.length)throw Error('Ambiguous practitioner mapping; search withheld.');
 const l=locations.filter(x=>x.isActive===true&&/camberwell|greville|online consultation|victoria st/i.test(x.name??'')).map(x=>({id:x.id,name:x.name}));
 for(const x of [...p,...l])if(!Number.isSafeInteger(x.id)||typeof x.name!=='string')throw Error('Unexpected catalog response.');
 return {practitioners:p.sort((a,b)=>a.name.localeCompare(b.name)),locations:l.sort((a,b)=>a.name.localeCompare(b.name))};
}
export async function readPages(get:(path:string)=>Promise<any>, kind:'practitioners'|'locations') {
 const rows:any[]=[], seen=new Set<string>();let cursor='';
 for(let n=0;n<100;n++){
  const raw=unwrapZanda(await get(`/api/v1/${kind}?`+new URLSearchParams({pageSize:'50',...(cursor?{cursor}:{})})));
  if(!Array.isArray(raw?.items)||typeof raw.hasNextPage!=='boolean')throw Error('Unexpected catalog response.');
  rows.push(...raw.items.map((x:any)=>x.data??x));if(!raw.hasNextPage)return rows;
  if(typeof raw.nextCursor!=='string'||!raw.nextCursor||seen.has(raw.nextCursor))throw Error('Incomplete catalog response.');
  cursor=raw.nextCursor;seen.add(cursor);
 }
 throw Error('Catalog pagination limit reached.');
}
export function projectIntervals(raw:any, search:FreeSearch, now=new Date()):FreeResult {
 const q=validateSearch(search,now),x=unwrapZanda(raw);
 if(!Array.isArray(x?.data?.availability))throw Error('Unexpected availability response; no free time displayed.');
 const result:FreeInterval[]=[];const seen=new Set<string>();
 for(const group of x.data.availability){
  if(group.practitioner?.id!==q.practitionerId||group.location?.id!==q.locationId||!Array.isArray(group.slots))throw Error('Availability scope mismatch; no free time displayed.');
  for(const s of group.slots){
   const stamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
   if(!stamp.test(s.start)||!stamp.test(s.end)||!validDay(s.start.slice(0,10))||!validDay(s.end.slice(0,10))||!Number.isFinite(Date.parse(s.start))||!Number.isFinite(Date.parse(s.end))||Date.parse(s.end)<=Date.parse(s.start))throw Error('Invalid free-time interval; no free time displayed.');
   if(melbourneDate(new Date(s.start))<q.from||melbourneDate(new Date(s.end))>q.to)throw Error('Free-time interval outside requested Melbourne dates.');
   const key=s.start+'|'+s.end;if(!seen.has(key)){seen.add(key);result.push({start:s.start,end:s.end});}
  }
 }
 return {...q,intervals:result.sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)),checkedAt:now.toISOString()};
}
export function requestGate(){let version=0;return {next:()=>++version,current:(v:number)=>v===version,invalidate:()=>{version++;}};}
export function intervalLabel(s:FreeInterval){const f=(v:string)=>new Date(v).toLocaleString('en-AU',{timeZone:'Australia/Melbourne',weekday:'short',year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});return `${f(s.start)} – ${f(s.end)} (Melbourne)`;}
