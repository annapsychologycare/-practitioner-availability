import {createHash} from 'node:crypto';
import {externalTestOrigin,permittedTestToken,testReply} from '../lib/client-test-access';
import {externalTestFixture} from '../lib/client-external-test-fixture';
import {validatePreferences,receiptText} from '../lib/client-test-receipt';

const MAX_BYTES=24576;
// Best-effort warm-instance suppression only. The event consumer MUST durably
// deduplicate requestId before emailing: instances/restarts cannot share this map.
const accepted=new Map<string,{digest:string;submittedAt:string}>();
const pending=new Map<string,{digest:string;result:Promise<Response>}>();
async function limitedBody(req:Request){
 const reader=req.body?.getReader();if(!reader)throw Error('Invalid request');
 let size=0;const parts:Uint8Array[]=[];
 try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('Too large');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
 return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
export default async(req:Request)=>{
 // No logging of URLs, tokens, request bodies or webhook responses.
 if(!externalTestOrigin(req))return testReply({error:'Test link unavailable'},404);
 if(req.method!=='POST')return testReply({error:'Method not allowed'},405);
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')||''))return testReply({error:'Invalid request'},415);
 if(Number(req.headers.get('content-length')||0)>MAX_BYTES)return testReply({error:'Request too large'},413);
 let input:any,state;
 try{
  input=JSON.parse(await limitedBody(req));
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==3||!['token','requestId','preferences'].every(k=>Object.hasOwn(input,k)))throw Error('Invalid request');
  if(!permittedTestToken(input.token,externalTestFixture.tokenHash,externalTestFixture.expiresAt))return testReply({error:'Test link unavailable'},404);
  if(typeof input.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId))throw Error('Invalid request');
  input.requestId=input.requestId.toLowerCase();state=validatePreferences(input.preferences);
 }catch(error){return testReply({error:error instanceof Error&&error.message==='Too large'?'Request too large':'Invalid request'},error instanceof Error&&error.message==='Too large'?413:400);}
 const webhook=process.env.PC_EXTERNAL_TEST_RECEIPT_WEBHOOK;
 if(!webhook)return testReply({error:'Test email service unavailable. Nothing has been queued by this request.'},503);
 try{const url=new URL(webhook);if(url.protocol!=='https:'||url.username||url.password)throw Error();}catch{return testReply({error:'Test email service unavailable'},503);}
 const digest=createHash('sha256').update(JSON.stringify(state)).digest('hex');
 const cached=accepted.get(input.requestId);
 if(cached)return cached.digest===digest?testReply({status:'queued',requestId:input.requestId,submittedAt:cached.submittedAt},202):testReply({error:'This test request was already accepted. Continue editing to start a new submission.'},409);
 const running=pending.get(input.requestId);
 if(running)return running.digest===digest?(await running.result).clone():testReply({error:'This test request is already in progress.'},409);
 // Bound warm-instance memory. Durable consumer deduplication is still required.
 if(accepted.size+pending.size>=1000)return testReply({error:'Test email service busy. Please retry later.'},503);
 const requestId=input.requestId,submittedAt=new Date().toISOString();
 const result=(async()=>{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetch(webhook,{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:controller.signal,body:JSON.stringify({version:1,kind:'anna-preference-test',requestId,submittedAt,clientName:'Anna Test',receiptText:receiptText(state,requestId,submittedAt)})});
   await response.body?.cancel();
   if(!response.ok)return testReply({error:'Test email queue did not confirm acceptance. Keep your selections and retry; email delivery is not confirmed.'},502);
   accepted.set(requestId,{digest,submittedAt});return testReply({status:'queued',requestId,submittedAt},202);
  }catch{return testReply({error:'Test email queue did not confirm acceptance. Keep your selections and retry; email delivery is not confirmed.'},502);}
  finally{clearTimeout(timeout);}
 })();
 pending.set(requestId,{digest,result});
 try{return (await result).clone();}finally{pending.delete(requestId);}
};
