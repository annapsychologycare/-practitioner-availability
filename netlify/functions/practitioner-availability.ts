import {getUser,refreshSession,verifyRequestOrigin} from '@netlify/identity';
import {allowedStaff,productionRequest,reply,SITE_ORIGIN} from '../lib/staff-policy';
import {serveAvailability} from '../lib/adhoc-service';
import publicData from './practitioners-data.json';
export default async (req:Request)=>{
 if(!productionRequest(req))return reply({error:'Unavailable on this origin'},503);
 try{
  await refreshSession();const user=await getUser();
  if(!user)return reply({error:'Sign in using Staff sign in to search live free time.'},401);
  if(!allowedStaff(user))return reply({error:'Not authorized'},403);
  if(req.method!=='GET')return reply({error:'Method not allowed'},405);
  if(req.headers.has('origin'))verifyRequestOrigin(req,{allowedOrigins:[SITE_ORIGIN]});
  const key=process.env.ZANDA_API_KEY;
  if(!key)return reply({error:'Live free-time search is not configured. Ask the administrator to configure the server connection.'},503);
  const get=async(path:string)=>{
   if(!/^\/api\/v1\/(practitioners|locations|practitioner-availability)\?/.test(path))throw Error('Unsupported path');
   const r=await fetch('https://zandaapi.zandahealth.com'+path,{method:'GET',headers:{'X-API-Key':key,Accept:'application/vnd.zandaapi+json','X-Time-Zone':'Australia/Melbourne'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error('Upstream unavailable');
   const text=await r.text();if(text.length>2000000)throw Error('Response too large');return JSON.parse(text);
  };
  // Only projected id/name catalogs or start/end intervals leave the server.
  return reply(await serveAvailability(new URL(req.url).searchParams,get,publicData.filter((p:any)=>!p.intake_availability_notes_paused).map(p=>p.name)));
 }catch{return reply({error:'Live free-time search could not be completed. Check dates and selections, then retry; no availability is assumed.'},502);}
};
