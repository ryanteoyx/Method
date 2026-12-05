// Read only the workbook parts needed for this template. Never execute spreadsheet formulas.
export async function readQueue(file){
 const fail=m=>{throw Error(m)},limit=2_000_000;
 if(!/\.xlsx$/i.test(file.name)||file.size>limit)fail('Choose a .xlsx invoice queue under 2 MB.');
 const b=new Uint8Array(await file.arrayBuffer()),v=new DataView(b.buffer),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true),decoder=new TextDecoder();
 if(b.length<22)fail("This is not a readable Excel workbook.");
 let e=b.length-22;while(e>=Math.max(0,b.length-65557)&&u32(e)!==0x06054b50)e--;if(e<0||e<b.length-65557||b.length<22||u32(e)!==0x06054b50)fail('This is not a readable Excel workbook.');
 const entries=new Map(),count=u16(e+10);if(count>300)fail('This workbook has too many parts.');let pos=u32(e+16);
 for(let i=0;i<count;i++){if(pos+46>b.length||u32(pos)!==0x02014b50)fail('Invalid workbook directory.');let n=u16(pos+28),name=decoder.decode(b.subarray(pos+46,pos+46+n));entries.set(name,{at:u32(pos+42),len:u32(pos+20),size:u32(pos+24),method:u16(pos+10)});pos+=46+n+u16(pos+30)+u16(pos+32);}
 async function xml(name){const x=entries.get(name);if(!x||x.size>limit||x.at+30>b.length)fail('A required worksheet is missing or too large.');const start=x.at+30+u16(x.at+26)+u16(x.at+28);if(start+x.len>b.length)fail('Incomplete workbook data.');
 let stream=new Blob([b.subarray(start,start+x.len)]).stream();if(x.method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));else if(x.method!==0)fail('Unsupported workbook compression.');
 const rd=stream.getReader(),parts=[];let sz=0;while(true){const {done,value}=await rd.read();if(done)break;sz+=value.length;if(sz>limit){await rd.cancel();fail('Workbook part exceeds 2 MB.')}parts.push(value)}
 const txt=await new Blob(parts).text();if(/<!DOCTYPE|<!ENTITY/i.test(txt))fail('Unsupported workbook XML.');const doc=new DOMParser().parseFromString(txt,'application/xml');if(doc.querySelector('parsererror'))fail('Invalid worksheet XML.');return doc;}
 const nodes=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name));const w=await xml('xl/workbook.xml'),sh=nodes(w,'sheet').find(x=>x.getAttribute('name')==='Invoice queue');if(!sh)fail('Use the sample queue template with a sheet named “Invoice queue”.');
 const id=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');const rel=nodes(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(x=>x.getAttribute('Id')===id);const target=rel?.getAttribute('Target')||'';const part=target.startsWith('/')?target.slice(1):'xl/'+target;if(!/^xl\/worksheets\/[\w.-]+\.xml$/.test(part))fail('Unsupported worksheet location.');
 const strs=entries.has('xl/sharedStrings.xml')?nodes(await xml('xl/sharedStrings.xml'),'si').map(el=>nodes(el,'t').map(n=>n.textContent).join('')):[];
 const rows=nodes(await xml(part),'row').map(row=>{const a={};for(const c of nodes(row,'c')){const col=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0],t=c.getAttribute('t'),val=nodes(c,'v')[0]?.textContent||'';if(col)a[col]=t==='s'?(strs[Number(val)]||''):t==='inlineStr'?nodes(c,'t').map(x=>x.textContent).join(''):val;}return a});
 const names=['Invoice','Supplier','PO line','Ordered','Accepted','Allocated','Billed','Bill price (S$)','PO price (S$)','Invoice value (S$)','Supplier group','Separate bills','Duplicate','Verify supplier','Completed'];
 const at=rows.findIndex(r=>Object.values(r).includes('Invoice')&&Object.values(r).includes('Supplier'));if(at<0)fail('Missing invoice queue headers.');const cols=names.map(n=>{const a=Object.keys(rows[at]).filter(k=>rows[at][k].trim()===n);if(a.length!==1)fail('Missing or duplicate column: '+n);return a[0]});
 const values=rows.slice(at+1).map(r=>cols.map(k=>(r[k]||'').trim())).filter(r=>r.some(Boolean));if(!values.length||values.length>100)fail('Use between 1 and 100 invoice rows.');
 return {name:file.name.slice(0,100),rows:values};
}
