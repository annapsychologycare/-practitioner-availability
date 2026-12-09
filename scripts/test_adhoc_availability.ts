import {describe,test,expect,mock,setSystemTime} from 'bun:test';
import {readFileSync,existsSync} from 'node:fs';
import {availabilityPath,choicesFromPages,dateRange,intervalLabel,projectIntervals,readPages,requestGate,unwrapZanda,validateSearch} from '../apps/practitioner-availability/utils/adhocAvailability';
const root=new URL('..',import.meta.url).pathname.replace(/\/$/,'');
const deploy=existsSync(root+'/deploy/netlify')?root+'/deploy':root;
const {serveAvailability}=await import(deploy+'/netlify/lib/adhoc-service');
const now=new Date('2026-12-09T04:30:00Z');
const q={practitionerId:26343,locationId:553777,from:'2026-12-10',to:'2026-12-16'};
const fixtures=JSON.parse(readFileSync(root+'/scripts/fixtures/adhoc_samples.json','utf8'));
const {nick,alex}=fixtures;
describe('Live free-time schema, dates and privacy',()=>{
 test('Nick sample: exact three start/end intervals, no appointment/client fields',()=>{const r=projectIntervals(nick,q,now);expect(r.intervals).toHaveLength(3);expect(r.intervals[0]).toEqual({start:'2026-12-15T10:00:00+11:00',end:'2026-12-15T11:00:00+11:00'});expect(Object.keys(r.intervals[0]).sort()).toEqual(['end','start']);expect(intervalLabel(r.intervals[0])).toContain('Melbourne');});
 test('Alex sample by one requested location, no cross-location flattening',()=>{for(const g of alex.data.availability){const r=projectIntervals({data:{availability:[g]}},{...q,practitionerId:g.practitioner.id,locationId:g.location.id},now);expect(r.intervals.length).toBe(g.slots.length);}expect(()=>projectIntervals(alex,q,now)).toThrow();});
 test('bridge normalized object, body object/string, text block and errors',()=>{expect(unwrapZanda(nick)).toEqual(nick);expect(unwrapZanda({status:200,body:JSON.stringify(nick)})).toEqual(nick);expect(unwrapZanda([{type:'text',text:JSON.stringify({status:200,body:nick})}])).toEqual(nick);expect(()=>unwrapZanda({status:403,body:{secret:'never display'}})).toThrow('Zanda request failed');expect(()=>unwrapZanda('bad')).toThrow();});
 test('tomorrow uses Melbourne day near UTC boundary and DST',()=>{expect(dateRange(7,new Date('2026-12-08T13:01:00Z'))).toEqual({from:'2026-12-10',to:'2026-12-16'});expect(dateRange(7,new Date('2027-04-03T14:30:00Z'))).toEqual({from:'2027-04-05',to:'2027-04-11'});expect(dateRange(28,now).to).toBe('2027-01-06');});
 test('31 inclusive max, no today/past/invalid/horizon overflow',()=>{expect(validateSearch({...q,to:'2027-01-09'},now).to).toBe('2027-01-09');for(const bad of [{from:'2026-12-09'},{to:'2027-01-10'},{from:'2026-02-30'},{to:'2027-03-04'},{from:'2026-12-17'},{practitionerId:0},{locationId:NaN}])expect(()=>validateSearch({...q,...bad},now)).toThrow();});
 test('zero distinct from schema/error; reject wrong scope/out-of-window/negative duration',()=>{expect(projectIntervals({data:{availability:[]}},q,now).intervals).toEqual([]);expect(projectIntervals({data:{availability:[{practitioner:{id:q.practitionerId},location:{id:q.locationId},slots:[]}]}},q,now).intervals).toEqual([]);for(const x of [{},{status:500},{data:{availability:[{practitioner:{id:1},location:{id:q.locationId},slots:[]}]}}])expect(()=>projectIntervals(x,q,now)).toThrow();const g=nick.data.availability[0];for(const slots of [[{start:'2026-12-09T10:00:00+11:00',end:'2026-12-09T11:00:00+11:00'}],[{start:'2026-12-15T11:00:00+11:00',end:'2026-12-15T10:00:00+11:00'}]])expect(()=>projectIntervals({data:{availability:[{...g,slots}]}},q,now)).toThrow();});
 test('exact reviewed identity, excludes inactive and surname collisions; catalogs project only id/name',()=>{const c=choicesFromPages([{id:1,displayName:'Nick Burden',isActive:true,emailAddress:'private'},{id:2,displayName:'Other Burden',isActive:true},{id:3,displayName:'Meg Edelman',isActive:false}],[{id:4,name:'183A Greville Street, Prahran',isActive:true,secret:'never'}],['Nick Burden']);expect(c).toEqual({practitioners:[{id:1,name:'Nick Burden'}],locations:[{id:4,name:'183A Greville Street, Prahran'}]});expect(()=>choicesFromPages([{id:1,displayName:'Nick Burden',isActive:true},{id:2,displayName:'Nick Burden',isActive:true}],[],['Nick Burden'])).toThrow('Ambiguous');});
 test('pagination completes and fails closed for absent/repeated cursor',async()=>{let i=0;expect(await readPages(async()=>++i===1?{items:[{data:{id:1}}],hasNextPage:true,nextCursor:'a'}:{items:[{data:{id:2}}],hasNextPage:false},'practitioners')).toEqual([{id:1},{id:2}]);await expect(readPages(async()=>({items:[],hasNextPage:true}),'locations')).rejects.toThrow('Incomplete');});
 test('stale selection, newer request and unmount invalidate old response',()=>{const g=requestGate();const old=g.next();g.invalidate();expect(g.current(old)).toBe(false);const current=g.next();expect(g.current(current)).toBe(true);const newer=g.next();expect(g.current(current)).toBe(false);g.invalidate();expect(g.current(newer)).toBe(false);});
 test('new endpoint only; no legacy client/appointment scans or cancelled provenance',()=>{const source=readFileSync(root+'/apps/practitioner-availability/AdHocAvailabilityTab.tsx','utf8')+readFileSync(root+'/apps/practitioner-availability/utils/adhocClient.ts','utf8');expect(source).not.toContain('/appointments');expect(source).not.toContain('clientId');expect(source).not.toContain('Cancelled');const server=readFileSync(deploy+'/netlify/functions/practitioner-availability.ts','utf8');expect(server).toContain('allowedStaff(user)');expect(server).toContain('productionRequest(req)');expect(server).toContain('process.env.ZANDA_API_KEY');expect(server).toContain('if(!user)');expect(server.indexOf('if(!user)')).toBeLessThan(server.indexOf('const key='));expect(server).not.toContain('console.log');});
 test('service rejects invalid params before upstream lookup',async()=>{let calls=0;await expect(serveAvailability(new URLSearchParams('url=https://evil'),async()=>{calls++;return{}},[])).rejects.toThrow();expect(calls).toBe(0);});
});
describe('Authenticated production proxy',()=>{
 test('401/403/method/origin guards, missing key, success projection, sanitized upstream error',async()=>{
  setSystemTime(now);
  let user:any=null,calls=0;
  mock.module('@netlify/identity',()=>({getUser:async()=>user,refreshSession:async()=>{},verifyRequestOrigin:(r:Request)=>{if(r.headers.get('origin')!=='https://pc-prac-availability.netlify.app')throw Error('origin');}}));
  const handler=(await import(deploy+'/netlify/functions/practitioner-availability')).default;
  const originalFetch=globalThis.fetch,oldKey=process.env.ZANDA_API_KEY,oldEnabled=process.env.STAFF_PRIVATE_ACCESS_ENABLED;
  const url='https://pc-prac-availability.netlify.app/.netlify/functions/practitioner-availability';
  const req=(suffix='',init?:RequestInit)=>new Request(url+suffix,init);
  try{
   process.env.STAFF_PRIVATE_ACCESS_ENABLED='true';delete process.env.ZANDA_API_KEY;
   globalThis.fetch=(async()=>{calls++;throw Error('private upstream body must not leak');}) as any;
   const anonymous=await handler(req());expect(anonymous.status).toBe(401);expect(anonymous.headers.get('Cache-Control')).toContain('no-store');expect(calls).toBe(0);
   user={id:'wrong',roles:[]};expect((await handler(req())).status).toBe(403);expect(calls).toBe(0);
   user={id:'62034e21-7b19-4dd4-b092-20fe230108bf',email:'anna@psychologycare.com.au',confirmedAt:'confirmed',roles:['staff-age']};
   expect((await handler(req('',{method:'POST'}))).status).toBe(405);expect((await handler(new Request('https://evil.example/.netlify/functions/practitioner-availability'))).status).toBe(503);
   expect((await handler(req('?action=catalog'))).status).toBe(503);expect(calls).toBe(0);
   process.env.ZANDA_API_KEY='unit-test-only';expect((await handler(req('?action=catalog',{headers:{Origin:'https://evil.example'}}))).status).toBe(502);expect(calls).toBe(0);
   const bad=await handler(req('?action=catalog'));expect(bad.status).toBe(502);expect(await bad.text()).not.toContain('private upstream');
   const paths:string[]=[];
   globalThis.fetch=(async(input:any,init:any)=>{const u=new URL(String(input));paths.push(u.pathname);expect(init.method).toBe('GET');expect(u.origin).toBe('https://zandaapi.zandahealth.com');const data=u.pathname.endsWith('/practitioners')?{items:[{data:{id:26343,displayName:'Nick Burden',isActive:true,emailAddress:'not returned'}}],hasNextPage:false}:u.pathname.endsWith('/locations')?{items:[{data:{id:553777,name:'673 Burke Road, Camberwell',isActive:true}}],hasNextPage:false}:nick;return Response.json(data);}) as any;
   const c=await handler(req('?action=catalog'));expect(c.status).toBe(200);expect(await c.text()).not.toContain('emailAddress');
   const response=await handler(req('?'+new URLSearchParams(Object.entries(q).map(([k,v])=>[k,String(v)]))));expect(response.status).toBe(200);const data=await response.json();expect(data.intervals).toHaveLength(3);expect(Object.keys(data.intervals[0]).sort()).toEqual(['end','start']);expect(paths).not.toContain('/api/v1/appointments');
  }finally{globalThis.fetch=originalFetch;if(oldKey===undefined)delete process.env.ZANDA_API_KEY;else process.env.ZANDA_API_KEY=oldKey;if(oldEnabled===undefined)delete process.env.STAFF_PRIVATE_ACCESS_ENABLED;else process.env.STAFF_PRIVATE_ACCESS_ENABLED=oldEnabled;mock.restore();setSystemTime();}
 });
});
