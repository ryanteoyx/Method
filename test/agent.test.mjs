import test from 'node:test';
import assert from 'node:assert/strict';
import {runAgent,functions} from '../agent.mjs';
import {context,preview} from '../preview.mjs';
// These are protocol unit tests. Live provider checks are documented separately.
test('managed proposal invokes read + preview and carries both IDs and the same tools on continuations',async()=>{
  const originalFetch=globalThis.fetch,originalKey=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='test-only';
  const replies=[
    {id:'unit-a',environment_id:'unit-env',status:'requires_action',steps:[{type:'function_call',id:'call-context',name:'get_work_context',arguments:{}}]},
    {id:'unit-b',environment_id:'unit-env',status:'requires_action',steps:[{type:'function_call',id:'call-preview',name:'preview_improvement',arguments:{kind:'supplier_ids',values:['SUP-STRAITS'],rule_type:'allow_partial_delivery_review'}}]},
    {id:'unit-c',environment_id:'unit-env',status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'{"kind":"proposal","message":"Straits pilot."}'}]}]}
  ],bodies=[];
  globalThis.fetch=async(_u,o)=>{bodies.push(JSON.parse(o.body));return Response.json(replies.shift());};
  try {
    const r=await runAgent({feedback:'Start with Straits only',preview,getContext:()=>context([])});
    assert.equal(r.receipt.affectedCount,1); assert.equal(r.receipt.totalMinor,100000);
    assert.deepEqual(r.tools.map(t=>t.name),['get_work_context','preview_improvement']);
    assert.deepEqual(bodies.map(b=>b.tools),[functions,functions,functions]);
    assert.equal(bodies[1].previous_interaction_id,'unit-a');assert.equal(bodies[2].previous_interaction_id,'unit-b');
    assert.equal(bodies[2].environment,'unit-env'); assert.equal(bodies[2].input[0].call_id,'call-preview');
    assert.equal(bodies[2].input[0].result.totalMinor,100000);assert.equal(r.mode,'live-managed-agent');
  } finally {globalThis.fetch=originalFetch;if(originalKey===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=originalKey;}
});
test('a plausible model response without tool verification cannot produce a live proposal',async()=>{
  const f=globalThis.fetch,k=process.env.GEMINI_API_KEY;process.env.GEMINI_API_KEY='test-only';
  globalThis.fetch=async()=>Response.json({id:'unverified',status:'completed',output_text:JSON.stringify({kind:'proposal',message:'Two invoices qualify.'})});
  try{await assert.rejects(runAgent({feedback:'Preview',getContext:context,preview}),{code:'AGENT_UNVERIFIED'});}
  finally{globalThis.fetch=f;if(k===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=k;}
});
