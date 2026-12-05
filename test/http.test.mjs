import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';import {server} from '../server.mjs';
test('independent sessions, revision, clarification, stale version rejection, undo and reset', async()=>{
 process.env.CHANGEDESK_MODE='fixture';
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const post=async(path,d)=>{const r=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)});return [r.status,await r.json()]};
 try{
  const [_,first]=await post('/api/recommend',{mode:'fixture-preview'});assert.equal(first.receipt.affectedCount,2);
  const [a,clar]=await post('/api/revise',{sessionId:first.sessionId,version:1,feedback:'keep this small'});assert.equal(a,200);assert.equal(clar.kind,'clarification');assert.equal(clar.version,1);
  const [b,next]=await post('/api/revise',{sessionId:first.sessionId,version:1,feedback:'Start with Straits Components only'});assert.equal(b,200);assert.equal(next.version,2);assert.deepEqual(next.receipt.affectedCaseIds,['INV-101']);assert.equal(next.receipt.totalMinor,100000);
  assert.equal((await post('/api/revise',{sessionId:first.sessionId,version:1,feedback:'all Preferred'}))[0],409);
  assert.equal((await post('/api/undo',{sessionId:first.sessionId,version:2}))[1].receipt.totalMinor,200000);
  const reset=(await post('/api/recommend',{mode:'fixture-preview'}))[1];assert.notEqual(reset.sessionId,first.sessionId);
  assert.equal((await post('/api/recommend',{evidenceSource:'upload',applicableToDemo:false}))[0],422);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
