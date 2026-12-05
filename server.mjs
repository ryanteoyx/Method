import {importQueue} from './queue-import.mjs';
import {receiptSummary} from './preview.mjs';
import http from 'node:http';
import {randomUUID,createHash} from 'node:crypto';
import {createReadStream,existsSync,statSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {preview,context,fixtureAction,initialScope} from './preview.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.join(here,'public');
const sessions=new Map(); const ttl=2*60*60*1000;
const error=(code,msg)=>Object.assign(new Error(msg),{http:code});
const json=(res,code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj));};
async function body(req){let n=0,parts=[];for await(const p of req){n+=p.length;if(n>96000)throw error(413,'Request is too large.');parts.push(p);}try{return JSON.parse(Buffer.concat(parts).toString()||'{}');}catch{throw error(400,'Expected JSON.');}}
function exampleEvidence(){try{return JSON.parse(readFileSync(path.join(root,'recording-demo.json')));}catch{return {};}}
function exampleObs(){return exampleEvidence().observations??[];}
function observations(data){
 if(!Array.isArray(data))throw error(400,'Observations must be an array.');
 return data.slice(0,20).map((o,i)=>({id:String(o.id||'obs-'+(i+1)).slice(0,64),timestamp_seconds:Math.max(0,Number(o.timestamp_seconds)||0),action:String(o.action??o.text??'').slice(0,600),origin:String(o.origin||'recording').slice(0,80)})).filter(o=>o.action);
}
const liveEnabled=()=>process.env.CHANGEDESK_MODE!=='fixture'&&Boolean(process.env.GEMINI_API_KEY||process.env.GOOGLE_API_KEY);
const mime={'.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.webm':'video/webm','.woff2':'font/woff2','.ico':'image/x-icon','.md':'text/markdown','.vtt':'text/vtt; charset=utf-8'};
const activeLimit=Number(process.env.LIVE_RUN_BUDGET||200);let liveRuns=0, videoRuns=0;
function hash(data){return createHash('sha256').update(JSON.stringify(data)).digest('hex');}
function savedInitial(s){
 if(!s.sample||s.fixture)return null;
 try{
  const v=JSON.parse(readFileSync(path.join(here,'data/saved-proposal.json')));
  const source=exampleObs();
  if(!source.length||hash(source)!==v.observationHash||hash(s.obs)!==hash(observations(source)))return null;
  const receipt=preview(v.scope,s.records);
  if(!v.tools?.some(t=>t.name==='get_work_context'&&t.ok)||!v.tools.some(t=>t.name==='preview_improvement'&&t.ok)||!v.message)return null;
  return {kind:'proposal',mode:'saved-managed-agent',message:receiptSummary(receipt),scope:receipt.scope,receipt,tools:v.tools,generatedAt:v.generatedAt,revisionMode:liveEnabled()?'live-managed-agent':'fixture-preview'};
 }catch{return null;}
}
function mark(s,stage,label){
 if(!s.activity||s.activity.state!=='running')return;
 if(!s.activity.events.some(e=>e.stage===stage))s.activity.events.push({stage,label,at:new Date().toISOString()});
}
function agentContext(s,prev){
 const base=context(s.obs,s.records), corrections=s.corrections||[];
 return {...base,recording_subject:s.sample?'historical demo':'uploaded recording',recording_example:s.sample?base.recording_example:null,operator_interpretation:s.interpretation||null,operator_corrections:corrections,
  draft_procedure:s.obs.map(o=>{const edit=corrections.find(c=>c.observation_id===o.id);return {observation_id:o.id,timestamp_seconds:o.timestamp_seconds,action:edit?.corrected_action||o.action,origin:edit?'operator correction':'recording'};}),
  current_recommendation:prev?{revision:prev.version,message:prev.message,scope:prev.scope,affectedCaseIds:prev.receipt.affectedCaseIds,totalMinor:prev.receipt.totalMinor,currency:prev.receipt.currency}:null,
  prior_feedback:(s.turns||[]).slice(-6)
 };
}
async function action(s,feedback,prev){
 if(!prev){const cached=savedInitial(s);if(cached)return cached;}
 if(!liveEnabled()||s.fixture)return fixtureAction(feedback,prev,s.records);
 if(liveRuns>=activeLimit)throw error(429,'This demo has reached its live request allowance. Use the labelled sample preview.');
 liveRuns++;
 const began=Date.now();let result='failed';
 try{
 const {runAgent}=await import('./agent.mjs');const answer=await runAgent({feedback,previous:prev||null,observations:s.obs,preview:scope=>preview(scope,s.records),getContext:()=>agentContext(s,prev),onActivity:(stage,label)=>mark(s,stage,label),interactionId:s.interactionId||undefined});result=answer.kind;return answer;
  }catch(e){
   result=String(e?.code||'failure').slice(0,60);
   if(e?.httpStatus===429)throw error(429,'Gemini reached its event quota. Keep this version, use the sample, or retry later.');
   if(e?.code==='AGENT_CONNECTION')throw error(503,'Gemini did not respond in time or could not be reached.');
   if(e?.code==='AGENT_UNVERIFIED'||e?.code==='AGENT_PROTOCOL')throw error(502,'Gemini did not return a verified decision.');
   throw error(503,'The live Managed Agent could not finish this request.');
 }finally{console.info(JSON.stringify({event:'method.agent.turn',outcome:result,elapsedMs:Date.now()-began}));}
}
function outward(s,over={}){const last=s.history.at(-1);return {...last,sessionId:s.id,...over};}
function publicEvidence(source,obs,sample){
 const evidence={observations:obs,source:sample?'saved-gemini-video':'gemini-video',label:sample?'Saved Gemini video analysis':'Live Gemini video analysis',applicableToDemo:source.applicableToDemo===true};
 for(const name of ['interpretation','operationalInsight','recommendedImprovement','model','analyzedAt']){
  if(typeof source[name]==='string')evidence[name]=source[name].slice(0,1600);
 }
 if(Number.isFinite(source.duration_seconds))evidence.duration_seconds=source.duration_seconds;
 return evidence;
}
function publicRevision(p){
 const {kind,sessionId,version,parent_version,scope,receipt,message,mode,revisionMode,generatedAt,user_feedback,status}=p;
 return {queueSource:p.queueSource||null,kind,sessionId,version,parent_version,scope,receipt,message,mode,revisionMode,generatedAt,user_feedback,status,tools:(p.tools||[]).slice(0,8).map(({name,ok})=>({name,ok}))};
}
function resume(s){
 const {interpretation,corrections}=s.inflightStart||s;
 return {sessionId:s.id,current:publicRevision(s.history.at(-1)),history:s.history.slice(-12,-1).map(publicRevision),
  turns:(s.turns||[]).slice(-6),interpretation:interpretation||null,corrections:(corrections||[]).map(c=>({observationId:c.observation_id,correctedAction:c.corrected_action})),
  evidenceSource:s.sample?'demo':'upload',evidence:s.publicEvidence,busy:!!s.busy};
}
async function propose(s,feedback){
 const previous=s.history.at(-1),a=await action(s,feedback,previous);
 if(a.interactionId)s.interactionId=a.interactionId;
 if(a.kind!=='proposal'){
 if(!previous)throw error(422,a.message||'The agent needs more context to recommend an improvement.');
 return outward(s,{kind:a.kind,message:a.message,mode:a.mode,tools:a.tools||[]});}
 const receipt=preview(a.scope,s.records);const p={queueSource:s.queueSource||null,kind:'proposal',sessionId:s.id,version:++s.sequence,parent_version:previous?.version||null,scope:receipt.scope,receipt,message:a.message,mode:a.mode,revisionMode:a.revisionMode||(s.fixture||!liveEnabled()?'fixture-preview':'live-managed-agent'),generatedAt:a.generatedAt||null,tools:a.tools||[],interactionId:a.interactionId||null,user_feedback:feedback,status:'preview'};
 s.history.push(p);s.updated=Date.now();return p;
}
function session(id){let s=sessions.get(id);if(!s||Date.now()-s.updated>ttl)throw error(410,'This preview session expired. Reset to start again.');return s;}
const requests=new Map();
function allow(req,max,group){let now=Date.now(),key=group+':'+String(req.socket.remoteAddress||'');let entry=requests.get(key);if(!entry||now-entry.start>60000){entry={n:0,start:now};requests.set(key,entry);}if(++entry.n>max)throw error(429,'Too many requests. Please retry in a minute.');}
async function handler(req,res){
 const url=new URL(req.url,'http://localhost'),route=url.pathname;
 if(route==='/healthz'||route==='/api/status')return json(res,200,{ok:true,mode:liveEnabled()?'live-configured':'fixture-preview',service:'method.'});
 if(req.method==='GET'&&route==='/api/activity'){
  const s=session(url.searchParams.get('sessionId')),id=url.searchParams.get('activityId');const a=id&&s.activity?.id===id?s.activity:null;
  return json(res,200,a?{state:a.state,events:a.events}:{state:'idle',events:[]});
 }
 if(req.method==='POST'){
 if(req.headers.origin){let host;try{host=new URL(req.headers.origin).host;}catch{}if(host!==req.headers.host&&host!==req.headers['x-forwarded-host'])throw error(403,'Cross-site request blocked.');}
 if(route==='/api/analyze-recording'){allow(req,6,'video');if(videoRuns>=Number(process.env.VIDEO_RUN_BUDGET||15))throw error(429,'This demo has reached its recording analysis allowance. The saved example remains available.');if(/^video\/(mp4|webm|quicktime)/.test(req.headers['content-type']||''))videoRuns++;const {handleVideo}=await import('./video.mjs');return handleVideo(req,res);}
 if(!['/api/validate-queue','/api/recommend','/api/revise','/api/undo','/api/resume'].includes(route))throw error(404,'Not found.');
 allow(req,100,'proposals');const d=await body(req);if(!d||typeof d!=='object')throw error(400,'Expected an object.');
 if(route==='/api/validate-queue')return json(res,200,importQueue(d.queue).source);
 if(route==='/api/resume')return json(res,200,resume(session(d.sessionId)));
 if(route==='/api/recommend'){
  const uploaded=d.evidenceSource==='upload', sample=exampleObs();
  if(d.evidenceSource&&!['upload','demo','sample'].includes(d.evidenceSource))throw error(422,'Unknown evidence source.');
  let evidence;
  if(uploaded){const {lookupRecordingProof}=await import('./recording-proof.mjs');evidence=lookupRecordingProof(d.recordingProof,d);}
  else if(d.observations!==undefined&&JSON.stringify(observations(d.observations))!==JSON.stringify(observations(sample)))throw error(422,'The saved sample must use its original observations. Use a verified recording for a new procedure.');
  for(const [k,v] of sessions)if(Date.now()-v.updated>ttl)sessions.delete(k);if(sessions.size>=1000)throw error(429,'Too many open sessions.');
  const s={id:randomUUID(),obs:observations(uploaded?evidence.observations:sample),history:[],sequence:0,updated:Date.now(),fixture:d.mode==='fixture-preview',sample:!uploaded};
  if(d.queue!==undefined){const q=importQueue(d.queue);s.records=q.records;s.queueSource=q.source;}
  s.publicEvidence=publicEvidence(uploaded?evidence:exampleEvidence(),s.obs,s.sample);
  const p=await propose(s,'');sessions.set(s.id,s);return json(res,200,p);}
 const s=session(d.sessionId);
 const original={interpretation:s.interpretation,corrections:s.corrections,interactionId:s.interactionId};
 if(s.busy||s.history.at(-1).version!==d.version)throw error(409,'The proposal changed. Use the latest version.');s.busy=true;s.inflightStart=original;
 try{if(route==='/api/undo'){if(s.history.length<2)throw error(400,'There is no earlier proposal.');s.history.pop();const p=s.history.at(-1);s.turns=(s.turns||[]).filter(t=>t.revision<=p.version);s.interactionId=p.interactionId;s.updated=Date.now();return json(res,200,outward(s));}
 if(typeof d.feedback!=='string'||!d.feedback.trim()||d.feedback.length>1800)throw error(400,'Enter feedback of 1–1,800 characters.');
 if(d.operatorInterpretation && typeof d.operatorInterpretation.text==='string'){s.interpretation={text:d.operatorInterpretation.text.slice(0,1000),status:String(d.operatorInterpretation.status||'operator comment').slice(0,90)};}
 if(Array.isArray(d.operatorCorrections))s.corrections=d.operatorCorrections.slice(0,20).flatMap(c=>{const original=s.obs.find(o=>o.id===c?.observationId);return original&&typeof c.correctedAction==='string'?[{observation_id:original.id,original_action:original.action,corrected_action:c.correctedAction.slice(0,600),origin:'operator correction'}]:[];});
 const feedback=d.feedback.trim();s.activity=typeof d.activityId==='string'&&/^[\w-]{8,80}$/.test(d.activityId)?{id:d.activityId,state:'running',events:[]}:null;
 try{
  const r=await propose(s,feedback);
  s.turns=[...(s.turns||[]).slice(-5),{revision:r.version,operator_feedback:feedback,response:r.message,kind:r.kind}];
  if(s.activity){
   mark(s,'complete',r.mode==='fixture-preview'?'Finished the sample preview':r.kind==='clarification'?'Prepared a clarification':r.kind==='explanation'?'Prepared an explanation':'Updated the recommendation');
   s.activity.state='done';
  }
  return json(res,200,r);
 }catch(e){Object.assign(s,original);if(s.activity)s.activity.state='failed';throw e;}
 }finally{s.busy=false;delete s.inflightStart;}
 }
 if(!['GET','HEAD'].includes(req.method))throw error(405,'Method not supported.');
 // Preserve links shared during the earlier ChangeDesk rehearsal.
 const assetRoute=route==='/changedesk-walkthrough.mp4'&&existsSync(path.join(root,'method-walkthrough.mp4'))?'/method-walkthrough.mp4':route;
 const p=path.resolve(root,'.'+decodeURIComponent(assetRoute==='/'?'/index.html':assetRoute));if(!p.startsWith(root+path.sep)||!existsSync(p)||!statSync(p).isFile())throw error(404,'Not found.');
 const size=statSync(p).size,headers={'Content-Type':mime[path.extname(p)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Accept-Ranges':'bytes','Cache-Control':'no-cache'};let a=0,b=size-1,status=200;
 if(req.headers.range){const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);if(!m||Number(m[1])>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();}a=Number(m[1]);b=m[2]?Math.min(Number(m[2]),b):b;if(b<a)throw error(416,'Invalid media range.');headers['Content-Range']='bytes '+a+'-'+b+'/'+size;status=206;}
 res.writeHead(status,{...headers,'Content-Length':Math.max(0,b-a+1)});if(req.method==='HEAD'||!size)return res.end();await pipeline(createReadStream(p,{start:a,end:b}),res);
}
export const server=http.createServer((req,res)=>handler(req,res).catch(e=>{if(!res.headersSent)json(res,e.http||500,{error:e.http?e.message:'The request could not be completed.'});else if(!res.destroyed)res.end();}));
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))server.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('method. listening on '+server.address().port));
