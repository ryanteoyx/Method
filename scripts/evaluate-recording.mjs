// Paid, explicit smoke test. The positive clip is packaged synthetic evidence.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const arg=k=>process.argv[process.argv.indexOf(k)+1],has=k=>process.argv.includes(k);
if(!has('--base'))throw Error('Use --base with a trusted Method deployment. Optionally pass --unrelated with a synthetic MP4.');
const base=arg('--base'),set=[{name:'synthetic invoice',file:new URL('../public/recording-demo.mp4',import.meta.url),matches:true}];
if(has('--unrelated'))set.push({name:'synthetic unrelated clip',file:arg('--unrelated'),matches:false});
for(const item of set){
 const t=Date.now(),r=await fetch(new URL('/api/analyze-recording',base),{method:'POST',headers:{'Content-Type':'video/mp4'},body:readFileSync(item.file),signal:AbortSignal.timeout(175000)});
 assert.equal(r.status,200,item.name+' analysis HTTP '+r.status);const a=await r.json();
 assert.equal(a.source,'gemini-video');assert(a.observations.length>0);assert.equal(a.applicableToDemo,item.matches);assert.equal(typeof a.recordingProof,'string');assert.equal(a.recordingProof.length,43);
 const decision=await fetch(new URL('/api/recommend',base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({evidenceSource:'upload',recordingProof:a.recordingProof,mode:'fixture-preview'})});
 assert.equal(decision.status,item.matches?200:422);if(item.matches)assert.equal((await decision.json()).receipt.totalMinor,200000);
 console.log(JSON.stringify({case:item.name,pass:true,source:a.source,model:a.model,observations:a.observations.length,eligible:item.matches,proofCheckStatus:decision.status,elapsedMs:Date.now()-t}));
}
