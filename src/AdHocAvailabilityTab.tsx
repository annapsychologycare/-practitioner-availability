import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {Practitioner} from './types';
import PractitionerNotes from './components/PractitionerNotes';
import {availabilityHorizon} from './utils/availabilityHorizon';
import {dateRange,FREE_TIME_WARNING,intervalLabel,requestGate,validateSearch,type Choice,type FreeResult} from './utils/adhocAvailability';
import {freeTimeClient} from './utils/adhocClient';

/** Staff read-only diary free-time search. Never scans appointments or clients. */
const AdHocAvailabilityTab:React.FC<{practitioners:Practitioner[]}>=({practitioners})=>{
 const names=practitioners.filter(p=>!(p as any).intake_availability_notes_paused).map(p=>p.name).sort().join('|');
 const client=useMemo(()=>freeTimeClient(names.split('|')),[names]);
 const gate=useRef(requestGate());
 const catalogGate=useRef(requestGate());
 const [catalog,setCatalog]=useState<{practitioners:Choice[];locations:Choice[]}>({practitioners:[],locations:[]});
 const [practitionerId,setPractitioner]=useState(''),[locationId,setLocation]=useState('');
 const [range,setRange]=useState(()=>dateRange()),[result,setResult]=useState<FreeResult|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[catalogBusy,setCatalogBusy]=useState(false);
 const selected=catalog.practitioners.find(p=>String(p.id)===practitionerId);
 const practitioner=practitioners.find(p=>p.name===selected?.name);
 const location=catalog.locations.find(l=>String(l.id)===locationId);
 const clear=()=>{gate.current.invalidate();setResult(null);setError('');setBusy(false);};
 const loadCatalog=async()=>{clear();setCatalogBusy(true);const v=catalogGate.current.next();try{const x=await client.catalog();if(catalogGate.current.current(v)){setCatalog(x);setPractitioner('');setLocation('');}}catch(e:any){if(catalogGate.current.current(v))setError(e.message??'Catalog unavailable.');}finally{if(catalogGate.current.current(v))setCatalogBusy(false);}};
 useEffect(()=>{void loadCatalog();return()=>{gate.current.invalidate();catalogGate.current.invalidate();};},[client]);
 // New Melbourne day invalidates yesterday's results, even in a long-open tab.
 useEffect(()=>{let today=availabilityHorizon().today;const id=setInterval(()=>{const next=availabilityHorizon().today;if(next!==today){today=next;clear();setRange(dateRange());}},30000);return()=>clearInterval(id);},[]);
 const search=async()=>{
  clear();const v=gate.current.next();setBusy(true);
  try{const q=validateSearch({practitionerId:Number(practitionerId),locationId:Number(locationId),...range});const x=await client.search(q);if(gate.current.current(v))setResult(x);}
  catch(e:any){if(gate.current.current(v))setError(e.message??'Search unavailable; no free time assumed.');}
  finally{if(gate.current.current(v))setBusy(false);}
 };
 const copy=async()=>{if(!result||!selected||!location)return;try{await navigator.clipboard.writeText([`Staff review only: ${selected.name} — ${location.name}`,`Queried ${result.from} to ${result.to} (Melbourne); checked ${new Date(result.checkedAt).toLocaleString('en-AU',{timeZone:'Australia/Melbourne'})}`,FREE_TIME_WARNING,...result.intervals.map(intervalLabel)].join('\n'));}catch{setError('Copy unavailable. Select and copy the displayed intervals instead.');}};
 const h=availabilityHorizon();
 return <section className="space-y-4" aria-label="Ad-hoc live free-time search">
  <h2 className="text-xl font-bold">Ad-hoc Availability</h2>
  <p className="text-sm">Search Zanda live free time for one practitioner and one location. All dates and times are Australia/Melbourne. The recurring availability snapshot above is unchanged.</p>
  <div role="note" className="alert alert-warning text-sm">{FREE_TIME_WARNING}</div>
  <p className="text-sm">Practitioners whose availability is paused by Anna are withheld from this search. Other intake restrictions remain in force.</p>
  <div className="flex flex-wrap items-end gap-3">
   <label className="flex flex-col gap-1">Practitioner<select aria-label="Ad-hoc practitioner" className="select select-bordered" value={practitionerId} disabled={catalogBusy} onChange={e=>{clear();setPractitioner(e.target.value);}}><option value="">Select practitioner</option>{catalog.practitioners.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <label className="flex flex-col gap-1">Zanda location<select aria-label="Ad-hoc location" className="select select-bordered" value={locationId} disabled={catalogBusy} onChange={e=>{clear();setLocation(e.target.value);}}><option value="">Select one location</option>{catalog.locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
   <label className="flex flex-col gap-1">From<input aria-label="Free time from" className="input input-bordered" type="date" min={h.from.slice(0,10)} max={h.to.slice(0,10)} value={range.from} onChange={e=>{clear();setRange({...range,from:e.target.value});}} /></label>
   <label className="flex flex-col gap-1">To (inclusive)<input aria-label="Free time to" className="input input-bordered" type="date" min={range.from} max={h.to.slice(0,10)} value={range.to} onChange={e=>{clear();setRange({...range,to:e.target.value});}} /></label>
  </div>
  <div className="flex flex-wrap gap-2 items-center">
   {[7,14,28].map(days=><button className="btn btn-outline btn-sm" key={days} onClick={()=>{clear();setRange(dateRange(days));}}>Next {days} days from tomorrow</button>)}
   <button className="btn btn-primary" disabled={!practitionerId||!locationId||busy||catalogBusy} onClick={search}>{busy?'Searching…':'Search live free time'}</button>
   <button className="btn btn-ghost btn-sm" disabled={catalogBusy||busy} onClick={loadCatalog}>{catalogBusy?'Loading selections…':'Reload selections / after sign-in'}</button>
   <span className="text-xs">Maximum 31 inclusive days per search.</span>
  </div>
  {practitioner&&<><PractitionerNotes practitioner={practitioner}/><p className="alert alert-info text-sm">Existing practitioner restrictions and intake holds still apply. Free time does not change acceptance status, leave, location arrangements or suitability.</p></>}
  {practitioner&&((practitioner as any).acceptingNewClients===false||String((practitioner as any).acceptingNewClients).toLowerCase()==='no')&&<p role="note" className="alert alert-warning">Not accepting new clients. This search does not override that restriction; staff review for existing clients only.</p>}
  {error&&<div role="alert" className="alert alert-error">{error}</div>}
  {busy&&<p role="status">Fetching live free-time intervals from Zanda…</p>}
  {result&&!busy&&<div className="space-y-3" aria-label="Live free-time results">
   <h3 className="font-semibold">{selected?.name} — {location?.name}</h3>
   <p>{result.intervals.length} free-time interval{result.intervals.length===1?'':'s'} · {result.from} to {result.to} inclusive · Melbourne</p>
   <p className="text-xs">Checked {new Date(result.checkedAt).toLocaleString('en-AU',{timeZone:'Australia/Melbourne'})} Melbourne. Live results are not saved to the recurring snapshot.</p>
   {result.intervals.length===0?<p role="status">No free-time intervals returned for this practitioner, location and date range. This does not establish availability elsewhere.</p>:<><ul className="space-y-2">{result.intervals.map(s=><li className="border rounded-lg p-3" key={s.start+'|'+s.end}>{intervalLabel(s)}</li>)}</ul><button className="btn btn-outline btn-sm" onClick={copy}>Copy intervals with limitations</button></>}
  </div>}
 </section>;
};
export default AdHocAvailabilityTab;
