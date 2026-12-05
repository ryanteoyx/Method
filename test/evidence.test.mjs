import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const here=new URL('../',import.meta.url);const read=async name=>readFile(new URL(name,here));const hash=v=>createHash('sha256').update(v).digest('hex');
test('saved analysis is bound to the playable clip, and the saved recommendation to its observations',async()=>{
 const clip=await read('public/recording-demo.mp4'),analysis=JSON.parse(await read('public/recording-demo.json')),saved=JSON.parse(await read('data/saved-proposal.json'));
 assert.equal(analysis.media_sha256,hash(clip));assert.ok(analysis.observations.length>=2);assert(analysis.model);assert(analysis.applicableToDemo);assert.equal(saved.observationHash,hash(JSON.stringify(analysis.observations)));assert.equal(saved.receipt.totalMinor,200000);assert.deepEqual(saved.receipt.affectedCaseIds,['INV-101','INV-102']);assert.deepEqual([...new Set(saved.tools.filter(t=>t.ok).map(t=>t.name))].sort(),['get_work_context','preview_improvement']);
 for(const o of analysis.observations){assert(Number.isFinite(o.timestamp_seconds)&&o.timestamp_seconds>=0&&o.timestamp_seconds<analysis.duration_seconds);assert(o.action?.length>0);}
});

test('Excel example on the home page links an actual workbook and the evidence names its source',async()=>{
 const file=await read('public/INV-100.xlsx'),page=String(await read('public/index.html')),a=JSON.parse(await read('public/recording-demo.json')),saved=JSON.parse(await read('data/saved-proposal.json'));
 assert.equal(file.readUInt32LE(0),0x04034b50);assert.equal(a.workbook,'/INV-100.xlsx');assert.match(a.capture,/Microsoft Excel/);assert.match(page,/Review Excel walkthrough/);assert.match(page,/href="\/INV-100.xlsx" download/);assert.equal(saved.mediaHash,a.media_sha256);
});
