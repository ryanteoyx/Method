import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {server} from '../server.mjs';

// Simulated provider transport: the public route and deterministic evaluator are real.
test('feedback activity matches completed operations and includes the corrected draft in the next turn', async()=>{
 const native=globalThis.fetch,key=process.env.GEMINI_API_KEY,mode=process.env.CHANGEDESK_MODE;
 process.env.GEMINI_API_KEY='test';delete process.env.CHANGEDESK_MODE;
 const steps=[], controls=[];let requests=0;
 globalThis.fetch=async(url,options)=>{
  if(!String(url).includes('generativelanguage.googleapis.com'))return native(url,options);
  const n=requests++,i=n%3;steps.push(JSON.parse(options.body));
  await new Promise(ok=>{controls[n]=ok;});
  const id='test-int-'+n,environment_id='test-env';
  return Response.json(i<2?{id,environment_id,status:'requires_action',steps:[{type:'function_call',id:'test-call-'+n,name:i===0?'get_work_context':'preview_improvement',arguments:i===0?{}:{rule_type:'allow_partial_delivery_review',kind:'supplier_ids',values:['SUP-STRAITS']}}]}:{id,environment_id,status:'completed',output_text:JSON.stringify({kind:'proposal',message:'Straits Components pilot.'})});
 };
 try{
  server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
  const post=async(route,d)=>{const r=await native(base+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)});assert.equal(r.status,200);return r.json();};
  const first=await post('/api/recommend',{});assert.equal(first.mode,'saved-managed-agent');
  const d={sessionId:first.sessionId,version:1,activityId:'test-method-1',feedback:'Straits Components only.',operatorCorrections:[{observationId:'obs-01',correctedAction:'First inspect the billing record.'}]};
  const snap=async(id=d.activityId)=>(await native(base+'/api/activity?sessionId='+first.sessionId+'&activityId='+id)).json();
  const waitReq=async n=>{for(let i=0;i<100&&!controls[n];i++)await new Promise(r=>setTimeout(r,5));assert.equal(typeof controls[n],'function');};
  const revised=post('/api/revise',d);
  await waitReq(0);assert.deepEqual((await snap()).events.map(e=>e.stage),['requested']);assert.equal((await snap('other-run-000')).state,'idle');
  controls[0]();await waitReq(1);const c=steps[1].input[0].result;
  assert.deepEqual((await snap()).events.map(e=>e.stage),['requested','context']);
  assert.equal(c.current_recommendation.revision,1);assert.equal(c.draft_procedure[0].action,d.operatorCorrections[0].correctedAction);assert.equal(c.draft_procedure[0].origin,'operator correction');assert.notEqual(c.observations[0].action,c.draft_procedure[0].action);
  controls[1]();await waitReq(2);assert.deepEqual((await snap()).events.map(e=>e.stage),['requested','context','preview']);controls[2]();
  const r=await revised;assert.equal(r.receipt.totalMinor,100000);assert.equal(r.version,2);assert.equal((await snap()).state,'done');assert.equal((await snap()).events.at(-1).stage,'complete');
  const next=post('/api/revise',{...d,version:2,activityId:'test-method-2',feedback:'Keep that pilot for now.'});
  await waitReq(3);controls[3]();await waitReq(4);const c2=steps[4].input[0].result;
  assert.equal(c2.prior_feedback.at(-1).operator_feedback,d.feedback);assert.equal(c2.current_recommendation.revision,2);
  controls[4]();await waitReq(5);controls[5]();await next;
 }finally{for(const done of controls)done?.();globalThis.fetch=native;if(key===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=key;if(mode===undefined)delete process.env.CHANGEDESK_MODE;else process.env.CHANGEDESK_MODE=mode;server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));}
});
