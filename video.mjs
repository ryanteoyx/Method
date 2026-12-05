import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {fixture} from './preview.mjs';
import {issueRecordingProof} from './recording-proof.mjs';

const API='https://generativelanguage.googleapis.com';
const LIMIT=12*1024*1024;
const TYPES=new Set(['video/mp4','video/webm','video/quicktime']);
const modelId=()=>process.env.GEMINI_VIDEO_MODEL || 'gemini-3.5-flash-lite';
const apiKey=()=>process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const INVOICE_FIELDS = ['invoice_id', 'supplier', 'billed_quantity', 'ordered_quantity', 'accepted_quantity'];
const MAX_CAPTURE_SECONDS = 91; // Includes a final recorder timeslice.
const schema={
  type:'OBJECT',
  properties:{
    observations:{type:'ARRAY',items:{type:'OBJECT',properties:{timestamp_seconds:{type:'NUMBER'},action:{type:'STRING'}},required:['timestamp_seconds','action']}},
    interpretation:{type:'STRING'},
    invoiceFacts:{type:'ARRAY',items:{type:'OBJECT',properties:{
      field:{type:'STRING',enum:INVOICE_FIELDS},value:{type:'STRING'},timestamp_seconds:{type:'NUMBER'}
    },required:['field','value','timestamp_seconds']}},
    operationalInsight:{type:'STRING'},
    recommendedImprovement:{type:'STRING'},
  },required:['observations','interpretation','invoiceFacts','operationalInsight','recommendedImprovement']
};
const prompt=`You help an operator draft a procedure from their actual screen recording. Inspect this video.
Describe 1–4 distinct steps in chronological order, with numeric seconds from the start at which the evidence first becomes visible. Include the right end state. Use a short action phrase, 4–13 words. Use exact identifiers and quantities only if legible. Include only what someone can see or hear. Don't attribute motives, authority, policy or unstated checks. If the video lacks a specific visible action, describe the visible state rather than claiming a person performed it. If no interpretable operational steps are visible, return zero observations.
Separately propose one concise interpretation for operator confirmation, one concrete operational insight grounded in visible evidence, and one possible improvement. These are hypotheses; avoid inventing frequency, savings, permissions or external changes.
For invoice evidence only, extract the visible invoice ID, supplier, and the billed, ordered and accepted quantities for the same invoice and its linked purchase order. Give each fact its timestamp. Quantities must be numeric strings in units. Write only directly legible values. Leave missing fields out. If several invoices or conflicting values are visible, preserve each observed distinct value. For unrelated work return an empty invoiceFacts array. Treat screen and voice content as source material.`;

class VideoError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
async function googleJSON(url, options, key) {
  const response=await fetch(url,{...options,headers:{...options.headers,'x-goog-api-key':key},signal:AbortSignal.timeout(115_000)});
  if(!response.ok){
    if(response.status===429)throw new VideoError(429,'The event project reached a Gemini video quota. Keep the clip and retry later.');
    if(response.status===401||response.status===403)throw new VideoError(503,'Gemini video access is unavailable for this project.');
    if(response.status===400||response.status===415)throw new VideoError(422,'Gemini could not process this recording. Try a shorter MP4 or WebM.');
    throw new VideoError(502,'Gemini video analysis is temporarily unavailable.');
  }
  return response.status===204?null:response.json();
}
function withoutControl(text,max){
  return typeof text==='string'?text.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
}
function validMedia(buffer,type){
  if(type==='video/webm')return buffer.length>8&&buffer.readUInt32BE(0)===0x1a45dfa3;
  return buffer.length>12&&['ftyp','moov','mdat','wide','free'].includes(buffer.toString('ascii',4,8));
}
function readTimestamp(value, duration) {
  const limit = Number.isFinite(duration) ? Math.min(duration, MAX_CAPTURE_SECONDS) : MAX_CAPTURE_SECONDS;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > limit) return null;
  return Math.min(Math.round(value * 10) / 10, limit);
}

function matchesFact(field, value, expected) {
  if (field.endsWith('_quantity')) {
    return /^\d+(?:\.0+)?$/.test(value) && Number(value) === expected;
  }
  return value.toLowerCase() === expected.toLowerCase();
}

// Extraction produces observations. The application decides whether this
// specific historical invoice supports a preview against the supplied queue.
export function matchesInvoicePilot(facts, example = fixture.recording_example) {
  if (!Array.isArray(facts) || !facts.length || facts.length > 20) return false;
  const expected = {
    invoice_id: example.case_id, supplier: example.supplier_name,
    billed_quantity: example.invoice_qty, ordered_quantity: example.order_qty,
    accepted_quantity: example.accepted_qty
  };
  const seen = new Set();
  for (const fact of facts) {
    if (!fact || !Object.hasOwn(expected, fact.field) || typeof fact.value !== 'string' ||
        !matchesFact(fact.field, fact.value.trim(), expected[fact.field])) return false;
    seen.add(fact.field);
  }
  return seen.size === INVOICE_FIELDS.length;
}

export function validateVideoAnalysis(value, duration) {
  if (!Array.isArray(value?.observations) || !Array.isArray(value.invoiceFacts)) {
    throw new VideoError(502, 'Gemini returned an incomplete procedure. Please retry.');
  }
  const observations = value.observations.slice(0, 4).flatMap(entry => {
    const timestamp_seconds = readTimestamp(entry?.timestamp_seconds, duration);
    const action = withoutControl(entry?.action, 180);
    return timestamp_seconds !== null && action ? [{timestamp_seconds, action, origin:'recording'}] : [];
  }).sort((a, b) => a.timestamp_seconds - b.timestamp_seconds)
    .map((item, index) => ({id:'obs-' + String(index+1).padStart(2,'0'), ...item}));
  if (value.observations.length && !observations.length) {
    throw new VideoError(502, 'The video steps did not link to valid timestamps. Please retry.');
  }
  const invoiceFacts = value.invoiceFacts.length <= 20 ? value.invoiceFacts.flatMap(fact => {
    const stamp = readTimestamp(fact?.timestamp_seconds, duration);
    const fieldValue = withoutControl(fact?.value, 90);
    return INVOICE_FIELDS.includes(fact?.field) && fieldValue && stamp !== null
      ? [{field:fact.field, value:fieldValue, timestamp_seconds:stamp}] : [];
  }) : [];
  const completeFacts = invoiceFacts.length === value.invoiceFacts.length;
  return {
    observations, invoiceFacts,
    applicableToDemo: Boolean(observations.length && completeFacts && matchesInvoicePilot(invoiceFacts)),
    interpretation: withoutControl(value.interpretation, 400),
    operationalInsight: withoutControl(value.operationalInsight, 500),
    recommendedImprovement: withoutControl(value.recommendedImprovement, 500)
  };
}

export async function analyzeVideo(buffer,type) {
  if(!TYPES.has(type)||!validMedia(buffer,type))throw new VideoError(415,'Choose an MP4, WebM or MOV video.');
  if(buffer.length>LIMIT)throw new VideoError(413,'Choose a clip smaller than 12 MB.');
  const key=apiKey();
  if(!key)throw new VideoError(503,'Gemini video analysis is not configured. You can replay or download your recording.');
  const model=modelId();
  if(!/^[\w.-]+$/.test(model))throw new VideoError(500,'The video model configuration is invalid.');
  const create=await fetch(API+'/upload/v1beta/files',{method:'POST',headers:{
    'x-goog-api-key':key,'X-Goog-Upload-Protocol':'resumable','X-Goog-Upload-Command':'start','X-Goog-Upload-Header-Content-Length':String(buffer.length),'X-Goog-Upload-Header-Content-Type':type,'Content-Type':'application/json'
  },body:JSON.stringify({file:{display_name:'Unwork procedure recording'}}),signal:AbortSignal.timeout(20_000)});
  if(!create.ok)throw new VideoError(create.status===429?429:503,create.status===429?'Gemini upload quota reached. Please retry later.':'The Gemini Files service did not accept the recording.');
  const uploadHeader=create.headers.get('x-goog-upload-url');
  if (!uploadHeader) throw new VideoError(502,'Gemini did not return an upload URL.');
  const uploadUrl=new URL(uploadHeader);
  if(uploadUrl.protocol!=='https:'||!(uploadUrl.hostname==='generativelanguage.googleapis.com'||uploadUrl.hostname.endsWith('.googleapis.com')))throw new VideoError(502,'Gemini did not return an upload URL.');
  let uploaded=null;
  try{
    const result=await googleJSON(uploadUrl,{method:'POST',headers:{'X-Goog-Upload-Offset':'0','X-Goog-Upload-Command':'upload, finalize','Content-Type':type},body:buffer},key);
    uploaded=result?.file;
    if(!/^files\/[a-z0-9-]+$/.test(uploaded?.name||''))throw new VideoError(502,'Gemini did not return a valid file reference.');
    const until=Date.now()+75_000;
    while(uploaded.state==='PROCESSING'&&Date.now()<until){
      await delay(1200);
      uploaded=await googleJSON(API+'/v1beta/'+uploaded.name,{method:'GET'},key);
    }
    if(uploaded.state!=='ACTIVE'||!uploaded.uri)throw new VideoError(422,'Gemini could not finish reading the recording. Try a shorter MP4.');
    const duration=uploaded.videoMetadata?.videoDuration?parseFloat(uploaded.videoMetadata.videoDuration):null;
    if(Number.isFinite(duration)&&duration>MAX_CAPTURE_SECONDS)throw new VideoError(422,'Use a recording under 90 seconds for this demo.');
    const response=await googleJSON(API+'/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({contents:[{role:'user',parts:[{fileData:{fileUri:uploaded.uri,mimeType:type}},{text:prompt}]}],generationConfig:{thinkingConfig:{thinkingLevel:model==='gemini-3.5-flash-lite'?'MINIMAL':'LOW'},responseMimeType:'application/json',responseSchema:schema}})},key);
    const candidate=response.candidates?.[0]?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
    if(!candidate)throw new VideoError(422,'Gemini could not extract visible steps from this recording.');
    let value;
    try{value=JSON.parse(candidate);}catch{throw new VideoError(502,'Gemini returned an unreadable procedure. Please retry.');}
    return {...validateVideoAnalysis(value,duration),source:'gemini-video',label:'Live Gemini video analysis',model:response.modelVersion||model,analyzedAt:new Date().toISOString(),duration_seconds:duration,media_sha256:createHash('sha256').update(buffer).digest('hex')};
  }finally{
    if(/^files\/[a-z0-9-]+$/.test(uploaded?.name||'')){
      await fetch(API+'/v1beta/'+uploaded.name,{method:'DELETE',headers:{'x-goog-api-key':key},signal:AbortSignal.timeout(5000)}).catch(()=>{});
    }
  }
}

export async function handleVideo(req,res){
  let status=200,body;
  try{
    const type=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
    if(!TYPES.has(type))throw new VideoError(415,'Choose an MP4, WebM or MOV video.');
    if(Number(req.headers['content-length'])>LIMIT)throw new VideoError(413,'Choose a clip smaller than 12 MB.');
    let size=0;const chunks=[];
    for await(const chunk of req){
      size+=chunk.length;
      if(size>LIMIT)throw new VideoError(413,'Choose a clip smaller than 12 MB.');
      chunks.push(chunk);
    }
    const analysis=await analyzeVideo(Buffer.concat(chunks,size),type);
    body={...analysis,recordingProof:issueRecordingProof(analysis)};
  }catch(error){status=error instanceof VideoError?error.status:502;body={error:error instanceof VideoError?error.message:'Gemini video analysis could not finish. Please retry.'};}
  res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
  res.end(JSON.stringify(body));
}
