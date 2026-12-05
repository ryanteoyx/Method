// Reference outcomes live outside the runtime and are never included in model context.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {performance} from 'node:perf_hooks';
const args=process.argv.slice(2), remote=args.includes('--live'), smoke=args.includes('--smoke');
const get=key=>args.includes(key)?args[args.indexOf(key)+1]:undefined;
const cases=JSON.parse(readFileSync(new URL('../evals/cases.json',import.meta.url)));
let base=get('--base'),local;
if(!base){
 if(remote)throw Error('--live requires an explicit --base. Full live suite can spend four managed-agent turns.');
 process.env.CHANGEDESK_MODE='fixture';
 const {server}=await import('../server.mjs');local=server;server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
}
const results=[],began=new Date().toISOString();
let previous;
try{
 for(const c of (smoke?cases.slice(0,2):cases)){
 const t=performance.now(),route=c.id==='initial'?'recommend':c.action||'revise';
 try{
 const body=c.id==='initial'?(remote?{}:{mode:'fixture-preview'}):{sessionId:previous.sessionId,version:previous.version,...(route==='revise'?{feedback:c.prompt,activityId:crypto.randomUUID()}:{})};
 const r=await fetch(new URL('/api/'+route,base),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(130000)});
 assert.equal(r.status,200,'HTTP '+r.status);
 const out=await r.json(),x=out.receipt;assert.equal(out.kind,c.kind);assert.equal(out.version,c.revision);
 assert.deepEqual(x.scope.values,c.scope);assert.deepEqual(x.affectedCaseIds,c.eligible);assert.equal(x.totalMinor,c.total);assert.equal(x.affectedCount,c.eligible.length);assert.equal(x.currency,'SGD');assert.equal(x.status,'preview');
 const ids=x.cases.map(v=>v.id);assert.equal(new Set(ids).size,8);assert.equal(ids.length,8);assert(!ids.includes('INV-100'));
 assert(!x.cases.some(v=>!Number.isSafeInteger(v.amountMinor)));assert.equal(x.cases.filter(v=>v.status==='eligible').reduce((s,v)=>s+v.amountMinor,0),x.totalMinor);
 for(const n of [103,104,105,106,107])assert.equal(x.cases.find(v=>v.id==='INV-'+n)?.status,'held');
 assert.equal(x.cases.find(v=>v.id==='INV-108')?.status,'completed');
 assert.equal(x.cases.find(v=>v.id==='INV-102')?.status,c.scope.includes('Preferred')?'eligible':'deferred');
 if(remote){assert.equal(out.mode,c.id==='initial'?'saved-managed-agent':'live-managed-agent');assert(out.tools?.some(v=>v.name==='get_work_context'&&v.ok));if(c.kind==='proposal')assert(out.tools.some(v=>v.name==='preview_improvement'&&v.ok));}
 else assert.equal(out.mode,'fixture-preview');
 if(c.kind==='clarification'){assert.match(out.message,/\?/);assert.match(out.message,/supplier|Straits|Harbour|pilot|scope/i);}
 if(c.id==='explain'){assert.match(out.message,/receipt|receiv|deliver|accept/i);assert.match(out.message,/no |not |missing|without|zero|none|hasn.t|lack|0\s+(?:units|accepted)/i);}
 results.push({scenario:c.id,pass:true,ms:Math.round(performance.now()-t),mode:out.mode,version:out.version,totalMinor:x.totalMinor});previous=out;
 }catch(e){results.push({scenario:c.id,pass:false,ms:Math.round(performance.now()-t),reason:e.message});process.exitCode=1;break;}
 }
}finally{
 if(local){local.closeAllConnections();await new Promise(r=>local.close(r));}
 const report={startedAt:began,source:remote?'hosted real provider (opening cached)':'offline fixture, no provider calls',base:local?'local':base,planned:smoke?2:cases.length,results};
 const json=JSON.stringify(report,null,2);console.log(json);if(get('--out'))writeFileSync(get('--out'),json+'\n');
}
