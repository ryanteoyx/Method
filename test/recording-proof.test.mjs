import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { createRecordingProofStore, lookupRecordingProof } from '../recording-proof.mjs';
import { handleVideo, matchesInvoicePilot, validateVideoAnalysis } from '../video.mjs';

function modelOutput() {
  return {
    observations: [
      {timestamp_seconds: 6, action: 'Open the accepted receipt.'},
      {timestamp_seconds: 0, action: 'Read supplier invoice INV-100.'}
    ],
    invoiceFacts: [
      {field:'invoice_id', value:'INV-100', timestamp_seconds:0},
      {field:'supplier', value:'Straits Components', timestamp_seconds:0},
      {field:'billed_quantity', value:'40', timestamp_seconds:0},
      {field:'ordered_quantity', value:'100', timestamp_seconds:6},
      {field:'accepted_quantity', value:'40', timestamp_seconds:6}
    ],
    interpretation: 'The operator compares the accepted and billed quantities.',
    operationalInsight: 'The invoice is held until the whole order arrives.',
    recommendedImprovement: 'Preview a partial-delivery rule.'
  };
}
function issuedAnalysis() {
  return {...validateVideoAnalysis(modelOutput(), 17), source:'gemini-video', media_sha256:'a'.repeat(64)};
}

test('pilot matching requires five consistent, timestamped facts and real observations', () => {
  const raw = modelOutput();
  const result = validateVideoAnalysis(raw,17);
  assert.equal(result.applicableToDemo,true);
  assert.deepEqual(result.observations.map(o=>[o.id,o.timestamp_seconds]),[['obs-01',0],['obs-02',6]]);
  assert.equal(matchesInvoicePilot([...raw.invoiceFacts,{field:'accepted_quantity',value:'0'}]),false);
  for (let i=0;i<raw.invoiceFacts.length;i++) {
    assert.equal(matchesInvoicePilot(raw.invoiceFacts.filter((_,j)=>j!==i)),false);
  }
  // A flag supplied by a model or client cannot supply missing evidence.
  assert.equal(validateVideoAnalysis({...raw,applicableToDemo:true,invoiceFacts:[]},17).applicableToDemo,false);
  assert.equal(validateVideoAnalysis({...raw,observations:[]},17).applicableToDemo,false);
  const invalid = [...raw.invoiceFacts,{...raw.invoiceFacts[0],timestamp_seconds:18}];
  assert.equal(validateVideoAnalysis({...raw,invoiceFacts:invalid},17).applicableToDemo,false);
  assert.throws(()=>validateVideoAnalysis({...raw,observations:[{timestamp_seconds:null,action:'Read'}]},17),/valid timestamps/);
});

test('opaque proof binds original analysis, enforces expiry and rejects changed browser claims', () => {
  let time=1000;
  const store=createRecordingProofStore({ttlMs:100,maxEntries:2,now:()=>time});
  const analysis=issuedAnalysis();
  const proof=store.issue(analysis);
  assert.match(proof,/^[a-zA-Z0-9_-]{43}$/);
  assert(!proof.includes('INV-100'));
  const original=structuredClone(analysis.observations);
  analysis.observations[0].action='mutated by caller';
  assert.deepEqual(store.lookup(proof).observations,original);
  store.lookup(proof).observations.length=0;
  assert.deepEqual(store.lookup(proof,{observations:original,applicableToDemo:true}).observations,original);
  assert.throws(()=>store.lookup(proof,{observations:analysis.observations}),{http:422});
  assert.throws(()=>store.lookup(proof,{applicableToDemo:false}),{http:422});
  assert.throws(()=>store.lookup('z'.repeat(43)),{http:422});
  time=1099;
  assert(store.lookup(proof).applicableToDemo);
  time=1100;
  assert.throws(()=>store.lookup(proof),/expired/);
});

test('proof store bounds storage, rejects unrelated analyses and cannot accept a bundled example as live',()=>{
  const store=createRecordingProofStore({maxEntries:2});
  const a=issuedAnalysis();
  const first=store.issue(a);
  const unrelated=store.issue({...a,applicableToDemo:false});
  assert.throws(()=>store.lookup(unrelated,{applicableToDemo:true}),/does not match/);
  const latest=store.issue(a);
  assert.notEqual(first,latest);
  assert.throws(()=>store.lookup(first),/expired/);
  assert(store.lookup(latest).applicableToDemo);
  assert.throws(()=>store.issue({...a,source:'saved-gemini-video'}),/completed video analysis/);
});

test('successful provider response issues a usable proof bound to the uploaded bytes; failed inputs do not',async t=>{
  const previous=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='test-key';
  t.after(()=>{ if(previous===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=previous; });
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const address=String(url);
    calls.push([address,opts.method]);
    if(address.includes('/upload/v1beta/files'))return new Response('',{headers:{'x-goog-upload-url':'https://generativelanguage.googleapis.com/test-upload'}});
    if(address.endsWith('/test-upload'))return Response.json({file:{name:'files/test-clip',state:'ACTIVE',uri:'https://generativelanguage.googleapis.com/v1beta/files/test-clip',videoMetadata:{videoDuration:'17s'}}});
    if(address.endsWith(':generateContent'))return Response.json({modelVersion:'test-model',candidates:[{content:{parts:[{text:JSON.stringify(modelOutput())}]}}]});
    if(opts.method==='DELETE')return new Response(null,{status:204});
    throw Error('Unexpected provider call');
  });
  async function post(bytes) {
    const req=Readable.from([bytes]);
    req.headers={'content-type':'video/mp4'};
    let code,payload;
    await handleVideo(req,{writeHead(status){code=status;},end(body){payload=JSON.parse(body);}});
    return [code,payload];
  }
  const file=Buffer.from('0000ftypisom00000000','ascii');
  const [code,payload]=await post(file);
  assert.equal(code,200);
  assert.equal(payload.media_sha256,createHash('sha256').update(file).digest('hex'));
  assert.deepEqual(lookupRecordingProof(payload.recordingProof).observations,payload.observations);
  assert.equal(calls.at(-1)[1],'DELETE');
  const [invalid,error]=await post(Buffer.from('invalid bytes'));
  assert.equal(invalid,415);
  assert.equal(error.recordingProof,undefined);
});
