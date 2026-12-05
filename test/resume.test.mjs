import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {server} from '../server.mjs';
import {issueRecordingProof} from '../recording-proof.mjs';

// Exercise the actual HTTP handler with streams, without creating a listening socket.
function post(route,body){
 return new Promise((resolve,reject)=>{
  const req=Readable.from([Buffer.from(JSON.stringify(body))]);Object.assign(req,{url:route,method:'POST',headers:{'content-type':'application/json'},socket:{remoteAddress:'resume-test'}});
  const res={writeHead(status,headers){this.status=status;this.headers=headers;this.headersSent=true;},end(raw){resolve([this.status,JSON.parse(raw),this.headers]);},destroy:reject};
  server.emit('request',req,res);
 });
}
test('resume recovers the committed current revision, bounded history and edits without private handles or cross-session state', async()=>{
 const [,seed]=await post('/api/recommend',{mode:'fixture-preview'});
 const sid=seed.sessionId,edit={text:'Partial units must have a matching receipt.',status:'Corrected by you'};
 const changes=[{observationId:'obs-01',correctedAction:'Locate the PO.'}];
 let latest=seed;
 for(let i=0;i<13;i++){
  const [status,p]=await post('/api/revise',{sessionId:sid,version:latest.version,feedback:i%2?'All Preferred suppliers':'Start with Straits only',operatorCorrections:changes,operatorInterpretation:edit});
  assert.equal(status,200);latest=p;
 }
 const [status,r,headers]=await post('/api/resume',{sessionId:sid});
 assert.equal(status,200);assert.equal(headers['Cache-Control'],'no-store');assert.equal(r.current.version,latest.version);assert.equal(r.current.receipt.totalMinor,100000);assert.equal(r.current.mode,'fixture-preview');
 assert.equal(r.busy,false);assert.equal(r.history.length,11);assert.deepEqual(r.history.map(p=>p.version),[3,4,5,6,7,8,9,10,11,12,13]);assert.equal(r.turns.length,6);
 assert.deepEqual(r.interpretation,edit);assert.deepEqual(r.corrections,changes);assert.equal(r.evidenceSource,'demo');assert.equal(r.evidence.source,'saved-gemini-video');assert.ok(r.evidence.observations.length);
 assert.doesNotMatch(JSON.stringify(r),/"(?:interactionId|callId|recordingProof|media_sha256|video)"/);
 const [,independent]=await post('/api/recommend',{mode:'fixture-preview'});const [,other]=await post('/api/resume',{sessionId:independent.sessionId});
 assert.equal(other.current.version,1);assert.deepEqual(other.history,[]);assert.deepEqual(other.corrections,[]);assert.deepEqual(other.turns,[]);
 const [,restored]=await post('/api/undo',{sessionId:sid,version:latest.version});const [,after]=await post('/api/resume',{sessionId:sid});
 assert.equal(after.current.version,restored.version);assert.equal(after.current.receipt.totalMinor,200000);assert.ok(after.history.every(p=>p.version<restored.version));
});
test('resume returns verified upload metadata only, and invalid and expired sessions return 410',async t=>{
 const proof=issueRecordingProof({source:'gemini-video',label:'private client label',model:'sample-model',duration_seconds:9,media_sha256:'a'.repeat(64),applicableToDemo:true,observations:[{id:'u1',timestamp_seconds:1,action:'Compare the received amount.',origin:'recording'}],interpretation:'Uploaded procedure.',video:'blob:unavailable',recordingProof:'private'});
 const [code,p]=await post('/api/recommend',{evidenceSource:'upload',recordingProof:proof,mode:'fixture-preview'});assert.equal(code,200);
 const [status,r]=await post('/api/resume',{sessionId:p.sessionId,evidenceSource:'demo'});assert.equal(status,200);assert.equal(r.evidenceSource,'upload');assert.equal(r.evidence.source,'gemini-video');assert.equal(r.evidence.interpretation,'Uploaded procedure.');assert.equal(r.evidence.observations[0].id,'u1');assert.equal(r.evidence.video,undefined);assert.equal(r.evidence.recordingProof,undefined);assert.equal(r.evidence.media_sha256,undefined);
 assert.equal((await post('/api/resume',{sessionId:'unknown'}))[0],410);
 const past=Date.now();t.mock.method(Date,'now',()=>past+2*3600*1000+10);
 assert.equal((await post('/api/resume',{sessionId:p.sessionId}))[0],410);
});
