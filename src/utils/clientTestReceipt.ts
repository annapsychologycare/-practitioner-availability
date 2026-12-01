import type {PreferenceState} from './clientPreferenceState';

// Remove hidden/stale conditional answers before they leave the page. Server
// independently validates and normalises this state against the fixed fixture.
export function activeTestPreferences(s:PreferenceState):PreferenceState{
 const slots:PreferenceState['slots']={},differentTime:PreferenceState['differentTime']={},waitlist:PreferenceState['waitlist']={};
 for(const key of s.selected){slots[key]=[...(s.slots[key]||[])];differentTime[key]=!!s.differentTime[key];if(differentTime[key])waitlist[key]={days:s.waitlist[key]?.days||'',times:s.waitlist[key]?.times||''};}
 return {...s,selected:[...s.selected],support:[...s.support],slots,differentTime,waitlist,questions:Object.fromEntries(Object.entries(s.questions).filter(([,q])=>q.trim())),contact:s.support.includes('phone')?s.contact:'',callback:s.support.includes('phone')?s.callback:'',days:s.support.includes('times')?s.days:'',timeOfDay:s.support.includes('times')?s.timeOfDay:'',location:s.support.includes('times')?s.location:''};
}
export function createTestReceiptSender(token:string){
 let requestId=crypto.randomUUID(),inFlight=false,accepted=false,snapshot:PreferenceState|null=null;
 return async(state:PreferenceState)=>{
  if(inFlight)throw Error('A test request is already pending.');
  if(accepted){requestId=crypto.randomUUID();accepted=false;snapshot=null;}
  // An acknowledgement can be lost after the event was accepted. Freeze the
  // attempted payload as well as its ID, so retries cannot change its meaning.
  snapshot??=activeTestPreferences(state);
  inFlight=true;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch('/.netlify/functions/client-test-receipt',{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({token,requestId,preferences:snapshot})});
   if(response.status!==202)throw Error('Queue acceptance not confirmed');
   const result=await response.json();
   if(result?.status!=='queued'||result.requestId!==requestId)throw Error('Queue acceptance not confirmed');
   accepted=true;
  }finally{clearTimeout(timer);inFlight=false;}
 };
}
