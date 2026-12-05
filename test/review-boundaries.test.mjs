import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {server} from '../server.mjs';
import {issueRecordingProof} from '../recording-proof.mjs';
import {createHash} from 'node:crypto';
const observations=[{id:'one',timestamp_seconds:1,action:'Read the synthetic test invoice.',origin:'recording'}];
test('recommendations select the server-held recording or the exact packaged sample',async()=>{
 process.env.CHANGEDESK_MODE='fixture';server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port, post=async b=>{const r=await fetch(base+'/api/recommend',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});return [r.status,await r.json()]};
 try{
 const accepted=issueRecordingProof({source:'gemini-video',observations,applicableToDemo:true,media_sha256:createHash('sha256').update('test').digest('hex')});
 const rejected=issueRecordingProof({source:'gemini-video',observations,applicableToDemo:false,media_sha256:createHash('sha256').update('other').digest('hex')});
 assert.equal((await post({observations}))[0],422);
 assert.equal((await post({evidenceSource:'different'}))[0],422);
 assert.equal((await post({evidenceSource:'upload',observations,applicableToDemo:true}))[0],422);
 assert.equal((await post({evidenceSource:'upload',recordingProof:rejected,applicableToDemo:true}))[0],422);
 assert.equal((await post({evidenceSource:'upload',recordingProof:accepted,observations:[]}))[0],422);
 const [status,ok]=await post({evidenceSource:'upload',recordingProof:accepted});assert.equal(status,200);assert.equal(ok.receipt.affectedCount,2);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('a failed provider turn preserves the prior revision and discards uncommitted corrections',async()=>{
 const native=globalThis.fetch,k=process.env.GEMINI_API_KEY,m=process.env.CHANGEDESK_MODE;
 process.env.GEMINI_API_KEY='test-only';delete process.env.CHANGEDESK_MODE;
 let seq=0,seen;
 globalThis.fetch=async(url,opts)=>{
  if(!String(url).includes('generativelanguage.googleapis.com'))return native(url,opts);
  if(++seq===1)return Response.json({error:{status:'RESOURCE_EXHAUSTED'}},{status:429});
  if(seq===2)return Response.json({id:'mock-context',status:'requires_action',steps:[{type:'function_call',id:'context',name:'get_work_context',arguments:{}}]});
  seen=JSON.parse(opts.body).input[0].result;
  return Response.json({id:'mock-done',status:'completed',output_text:JSON.stringify({kind:'clarification',message:'Which supplier should be included?'})});
 };
 try{
  server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
  const post=async(route,b)=>{const r=await native(base+'/api/'+route,{method:'POST',body:JSON.stringify(b)});return [r.status,await r.json()]};
  const [,first]=await post('recommend',{});const d={sessionId:first.sessionId,version:1,feedback:'Keep this small'};
  const [status]=await post('revise',{...d,operatorInterpretation:{text:'Not committed'},operatorCorrections:[{observationId:'obs-01',correctedAction:'Not committed'}]});assert.equal(status,429);
  const [ok,r]=await post('revise',d);assert.equal(ok,200);assert.equal(r.version,1);assert.equal(r.receipt.totalMinor,200000);assert.deepEqual(seen.operator_corrections,[]);assert.equal(seen.operator_interpretation,null);assert.deepEqual(seen.prior_feedback,[]);
 }finally{globalThis.fetch=native;if(k===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=k;if(m===undefined)delete process.env.CHANGEDESK_MODE;else process.env.CHANGEDESK_MODE=m;server.closeAllConnections();await new Promise(r=>server.close(r));}
});
