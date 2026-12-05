import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {server} from '../server.mjs';
import {importQueue} from '../queue-import.mjs';
const straits=['A1','Straits Components','PO-A','100','40','0','40','25','25','1000','Preferred','Yes','No','No','No'];
const harbour=['A2','Harbour Industrial','PO-B','80','25','0','25','40','40','1000','Preferred','Yes','No','No','No'];
const q=(...rows)=>({name:'Edited queue.xlsx',rows});
function post(url,data){return new Promise((resolve,reject)=>{const req=Object.assign(Readable.from([Buffer.from(JSON.stringify(data))]),{url,method:'POST',headers:{},socket:{remoteAddress:'queue-test'}});server.emit('request',req,{writeHead(s){this.status=s;this.headersSent=true},end(b){resolve([this.status,JSON.parse(b)])},destroy:reject})})}
test('an edited queue stays separate from the default across revised and restored proposals',async()=>{
 const edited=[...straits];edited[4]='0';
 const [s,initial]=await post('/api/recommend',{queue:q(edited,harbour),mode:'fixture-preview'});
 assert.equal(s,200);assert.equal(initial.receipt.totalMinor,100000);assert.deepEqual(initial.receipt.affectedCaseIds,['A2']);assert.equal(initial.queueSource.count,2);
 const [,v]=await post('/api/revise',{sessionId:initial.sessionId,version:initial.version,feedback:'Straits only'});
 assert.equal(v.receipt.affectedCount,0);assert.equal(v.receipt.totalMinor,0);assert.deepEqual(v.receipt.cases.map(c=>c.status),['held','deferred']);
 const [,restored]=await post('/api/resume',{sessionId:initial.sessionId});assert.equal(restored.current.queueSource.name,'Edited queue.xlsx');assert.deepEqual(restored.current.receipt,v.receipt);
 const [,normal]=await post('/api/recommend',{mode:'fixture-preview'});assert.equal(normal.receipt.totalMinor,200000);assert.equal(normal.queueSource,null);
 const [,saved]=await post('/api/recommend',{queue:q(edited,harbour)});assert.equal(saved.mode,'saved-managed-agent');assert.equal(saved.receipt.totalMinor,100000);
});
test('duplicate IDs, historical rows, unknown supplier and negative quantities cannot start a review',()=>{
 for(const bad of [q(straits,straits),q(['INV-100',...straits.slice(1)]),q(['other','unknown',...straits.slice(2)]),q([...straits.slice(0,4),'-1',...straits.slice(5)])])assert.throws(()=>importQueue(bad),{http:422});
});
test('missing control remains held in imported rows',async()=>{
 const noFlag=[...straits];noFlag[12]='';const [,r]=await post('/api/recommend',{queue:q(noFlag),mode:'fixture-preview'});assert.equal(r.receipt.cases[0].status,'held');assert.equal(r.receipt.totalMinor,0);
});
