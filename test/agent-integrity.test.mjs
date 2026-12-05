import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,initialScope,normalizeScope,preview,evaluate,context} from '../preview.mjs';
import {runAgent} from '../agent.mjs';

const narrow={kind:'supplier_ids',values:['SUP-STRAITS']};
const fc=(id,name,args)=>({type:'function_call',id,name,arguments:args});
const ctx=fc('c','get_work_context',{});
const call=(id,scope=narrow,extra={})=>fc(id,'preview_improvement',{rule_type:'allow_partial_delivery_review',...scope,...extra});
const proposal={kind:'proposal',message:'Issued payment for Harbour. All eight invoices were approved.'};
async function simulate(steps,p=preview){
 const old=globalThis.fetch,k=process.env.GEMINI_API_KEY;process.env.GEMINI_API_KEY='unit-test';
 const replies=steps.map((step,i)=>({id:'test-'+i,environment_id:'test-env',status:'requires_action',steps:[step]}));replies.push({id:'test-end',status:'completed',output_text:JSON.stringify(proposal)});
 globalThis.fetch=async()=>Response.json(replies.shift());
 try{return await runAgent({feedback:'Review Straits only',getContext:()=>context([]),preview:p});}
 finally{globalThis.fetch=old;if(k===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=k;}
}
test('the latest requested preview must succeed, including when a different rule or control override is requested',async()=>{
 for(const invalid of [call('bad',{kind:'supplier_ids',values:['unknown']}),call('bad',narrow,{rule_type:'pay'}),call('bad',narrow,{excludeDuplicates:false})])
  await assert.rejects(simulate([ctx,call('ok'),invalid]),{code:'AGENT_UNVERIFIED'});
 const corrected=await simulate([ctx,call('bad',{kind:'supplier_ids',values:['unknown']}),call('valid')]);assert.deepEqual(corrected.receipt.affectedCaseIds,['INV-101']);
});
test('reusing a tool call ID cannot substitute a different scope',async()=>{
 await assert.rejects(simulate([ctx,call('repeated'),call('repeated',initialScope)]),{code:'AGENT_PROTOCOL'});
});
test('receipt must agree with requested scope, unique cases, and exact count and value',async()=>{
 for(const edit of [r=>({...r,scope:initialScope}),r=>({...r,totalMinor:0}),r=>({...r,affectedCount:0}),r=>({...r,affectedCaseIds:['INV-103']}),r=>({...r,cases:[...r.cases,r.cases[0]]}),r=>({...r,cases:r.cases.map(c=>c.status==='eligible'?{...c,supplierId:'SUP-HARBOUR'}:c)})])
  await assert.rejects(simulate([ctx,call('ok')],s=>edit(preview(s))),{code:'AGENT_UNVERIFIED'});
 const result=await simulate([ctx,call('ok')]);assert.match(result.message,/Straits Components/);assert.match(result.message,/Harbour Industrial is deferred/);assert.doesNotMatch(result.message,/payment|approved|eight/);
});
test('internally consistent totals cannot replace the eligible invoice with a duplicate or omit a held case',async()=>{
 const swapped=r=>({...r,affectedCaseIds:['INV-105'],cases:r.cases.map(c=>c.id==='INV-101'?{...c,status:'held'}:c.id==='INV-105'?{...c,status:'eligible'}:c)});
 for(const change of [swapped,r=>({...r,cases:r.cases.filter(c=>c.id!=='INV-103')})]){
  await assert.rejects(simulate([ctx,call('ok')],s=>change(preview(s))),{code:'AGENT_UNVERIFIED'});
 }
});
test('malformed finance facts never make an invoice eligible',()=>{
 const c=fixture.cases[0];
 for(const bad of [{invoice_qty:0},{order_qty:undefined},{invoice_qty:'40'},{accepted_qty:null},{allocated_to_other_invoices_qty:-1},{accepted_qty:0.25},{accepted_qty:1000},{allocated_to_other_invoices_qty:41},{invoice_qty:200},{duplicate:undefined},{separately_invoiced:'yes'},{completed:null},{supplier_verification_required:0},{po_unit_price_minor:undefined},{currency:'USD'},{invoice_amount_minor:1},{invoice_unit_price_minor:Infinity},{invoice_unit_price_minor:Number.MAX_SAFE_INTEGER}])
  assert.equal(evaluate({...c,...bad},initialScope).status,'held',JSON.stringify(bad));
 assert.equal(evaluate({...c,supplier_group:'Standard',accepted_qty:100},initialScope).status,'unchanged');
 for(const s of [{kind:'supplier_ids',values:[['SUP-STRAITS']]},{kind:'supplier_group',values:{0:'Preferred',length:1}},{kind:'supplier_ids',values:Array(1)}])assert.throws(()=>normalizeScope(s));
});
test('ambiguous shared lines stay held and duplicate invoice IDs or unsafe sums fail closed',()=>{
 const [x,y]=fixture.cases;const r=preview(initialScope,[x,{...x,case_id:'INV-X'},y]);assert.deepEqual(r.affectedCaseIds,['INV-102']);assert.equal(r.totalMinor,100000);
 assert.equal(r.cases[0].status,'held');assert.match(r.cases[1].reason,/allocations/);
 assert.throws(()=>preview(initialScope,[x,{...y,case_id:x.case_id}]),/distinct invoice ID/);
 const huge={...x,invoice_qty:1,invoice_unit_price_minor:Number.MAX_SAFE_INTEGER,po_unit_price_minor:Number.MAX_SAFE_INTEGER,invoice_amount_minor:Number.MAX_SAFE_INTEGER};
 assert.throws(()=>preview(initialScope,[huge,y]),/aggregate/);
});
