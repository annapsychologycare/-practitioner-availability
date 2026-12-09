import {availabilityPath,choicesFromPages,projectIntervals,readPages,validateSearch,unwrapZanda,type FreeSearch,type FreeResult,type Choice} from './adhocAvailability';
const ORIGIN='https://pc-prac-availability.netlify.app';
export function freeTimeClient(reviewed:string[]){
 const production=window.location.origin===ORIGIN;
 const bridge=(window as any).tasklet;
 const get=async(path:string)=>{
  if(!bridge?.invokeTool)throw Error('Open the published app and use Staff sign in, or open this app in Tasklet preview.');
  // No arbitrary URLs, appointment scans, client lookups or writes.
  if(!/^\/api\/v1\/(practitioners|locations|practitioner-availability)\?/.test(path))throw Error('Unsupported request.');
  const raw=await bridge.invokeTool({connectionId:'conn_eps1awzjskk2nv579hf9',toolName:'remote_http_call',args:{url:'https://zandaapi.zandahealth.com'+path,method:'GET',extraHeaders:{Accept:'application/vnd.zandaapi+json','X-Time-Zone':'Australia/Melbourne'}}});
  try{return unwrapZanda(raw);}catch{console.error('Unexpected free-time service response; no data displayed.');throw Error('Zanda request failed. Please retry later.');}
 };
 const server=async(q:URLSearchParams)=>{
  const r=await fetch('/.netlify/functions/practitioner-availability?'+q,{credentials:'same-origin',cache:'no-store'});
  if(r.status===401||r.status===403)throw Error('Use Staff sign in above before searching live free time.');
  const x=await r.json();if(!r.ok)throw Error(x.error??'Live search unavailable.');return x;
 };
 return {
  catalog:async():Promise<{practitioners:Choice[];locations:Choice[]}>=>{
   if(production)return server(new URLSearchParams({action:'catalog'}));
   const [p,l]=await Promise.all([readPages(get,'practitioners'),readPages(get,'locations')]);return choicesFromPages(p,l,reviewed);
  },
  search:async(search:FreeSearch):Promise<FreeResult>=>{
   const q=validateSearch(search);
   if(production)return server(new URLSearchParams(Object.entries(q).map(([k,v])=>[k,String(v)])));
   return projectIntervals(await get(availabilityPath(q)),q);
  }
 };
}
