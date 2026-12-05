// Run after finalizing public/recording-demo.json, with an event-project Gemini key on the server.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runAgent} from '../agent.mjs';
import {context,preview} from '../preview.mjs';
const source=new URL('../public/recording-demo.json',import.meta.url);
const destination=new URL('../data/saved-proposal.json',import.meta.url);
const analysis=JSON.parse(await fs.readFile(source,'utf8'));
const {observations}=analysis;
const media=await fs.readFile(new URL('../public/recording-demo.mp4',import.meta.url));
const mediaHash=createHash('sha256').update(media).digest('hex');
if(analysis.source!=='saved-gemini-video'||analysis.media_sha256!==mediaHash)throw Error('The packaged sample must match the saved Gemini video analysis.');
if(!observations?.length)throw Error('A saved recording analysis is required.');
const r=await runAgent({feedback:'',observations,getContext:()=>({...context(observations),recording_subject:"historical demo",operator_interpretation:null,operator_corrections:[]}),preview});
if(r.kind!=='proposal'||!['get_work_context','preview_improvement'].every(name=>r.tools.some(t=>t.name===name&&t.ok))||r.receipt.affectedCount!==2||r.receipt.totalMinor!==200000)throw Error('The initial managed proposal did not verify against the synthetic queue.');
const artifact={
  schemaVersion:1,mode:'saved-managed-agent',source:'Saved real Gemini Managed Agent run',
  observationHash:createHash('sha256').update(JSON.stringify(observations)).digest('hex'),
  mediaHash,sourceAnalysisModel:analysis.model,generatedAt:new Date().toISOString(),agent:process.env.GEMINI_MANAGED_AGENT||'antigravity-preview-09-2026',
  model:r.agentModel,kind:r.kind,message:r.message,scope:r.scope,
  tools:r.tools.map(({name,ok})=>({name,ok})),
  receipt:{affectedCount:r.receipt.affectedCount,totalMinor:r.receipt.totalMinor,currency:r.receipt.currency,affectedCaseIds:r.receipt.affectedCaseIds}
};
await fs.writeFile(destination,JSON.stringify(artifact,null,2)+'\n');
console.log('Saved verified initial proposal:',artifact.observationHash,artifact.receipt);
