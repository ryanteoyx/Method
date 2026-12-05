import { readFileSync } from 'node:fs';
export const fixture=JSON.parse(readFileSync(new URL('./data/fixtures.json',import.meta.url)));
export const initialScope={kind:'supplier_group',values:['Preferred']};
export const supplierNames=Object.fromEntries(fixture.cases.map(c=>[c.supplier_id,c.supplier_name]));
const isText=s=>typeof s==='string'&&s.trim().length>0;
const qty=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
export function normalizeScope(s){
 if(Array.isArray(s?.values)&&s.kind==='supplier_group'&&s.values.length===1&&s.values[0]==='Preferred')return {kind:'supplier_group',values:['Preferred']};
 if(Array.isArray(s?.values)&&s.kind==='supplier_ids'&&s.values.length>0&&s.values.length<=5&&[...s.values].every(id=>isText(id)&&Object.hasOwn(supplierNames,id)))return {kind:s.kind,values:[...new Set(s.values)].sort()};
 throw Error('Unknown pilot scope. Choose a supplier in this queue or all Preferred suppliers.');
}
function evaluateRecord(input,scope,shared){
 const c=input&&typeof input==='object'?input:{};
 const amount=qty(c.invoice_qty,1)&&qty(c.invoice_unit_price_minor,1)?c.invoice_qty*c.invoice_unit_price_minor:null;
 const amountMinor=qty(amount,1)?amount:null;
 const base={id:c.case_id,supplier:c.supplier_name,supplierId:c.supplier_id,amountMinor,ordered:c.order_qty,accepted:c.accepted_qty,billed:c.invoice_qty};
 const result=(status,reason)=>({...base,status,reason});
 if(c.completed===true)return result('completed','Completed invoice; history is unchanged.');
 if(c.duplicate===true)return result('held','Duplicate control remains in force.');
 if(c.supplier_verification_required===true)return result('held','Supplier verification is still required.');
 if(![c.completed,c.duplicate,c.supplier_verification_required,c.separately_invoiced].every(x=>typeof x==='boolean'))return result('held','A required control is missing or unverified.');
 if(![c.case_id,c.po_line_id,c.supplier_id,c.supplier_name,c.supplier_group].every(isText)||c.currency!=='SGD')return result('held','Verify the invoice, supplier, order line and SGD currency before preview.');
 if(!qty(c.order_qty,1)||!qty(c.invoice_qty,1)||!qty(c.accepted_qty)||!qty(c.allocated_to_other_invoices_qty)||c.allocated_to_other_invoices_qty>c.accepted_qty||c.accepted_qty>c.order_qty||c.invoice_qty>c.order_qty)return result('held','Quantity or receipt-allocation evidence is missing or inconsistent.');
 if(amountMinor===null||!qty(c.po_unit_price_minor,1)||c.invoice_amount_minor!==amountMinor)return result('held','Verify prices and the invoice amount against the billed quantity.');
 if(c.invoice_unit_price_minor!==c.po_unit_price_minor)return result('held','Invoice unit price differs from the purchase order.');
 if(c.accepted_qty-c.allocated_to_other_invoices_qty<c.invoice_qty)return result('held',c.accepted_qty===0?'No accepted delivery on record.':'Accepted, unallocated quantity does not cover the invoice.');
 if(c.accepted_qty>=c.order_qty)return result('unchanged','Full receipt already satisfies the baseline rule.');
 if(c.supplier_group!=='Preferred'||!c.separately_invoiced)return result('held','The full-order receipt rule still applies.');
 if(shared)return result('held','Multiple invoices share this order line. Reconcile their receipt allocations before preview.');
 if(scope.kind==='supplier_ids'&&!scope.values.includes(c.supplier_id))return result('deferred','Deferred by your scope. The wider policy still applies.');
 return result('eligible',c.accepted_qty+' accepted; '+c.invoice_qty+' billed at the agreed price.');
}
export function evaluate(c,scope){return evaluateRecord(c,normalizeScope(scope),false);}
export function preview(input,records=fixture.cases){
 const scope=normalizeScope(input), ids=new Set(), lines=new Map();
 for(const c of records){
  if(!isText(c?.case_id)||ids.has(c.case_id))throw Error('Every preview row needs a distinct invoice ID.');
  ids.add(c.case_id);lines.set(c.po_line_id,(lines.get(c.po_line_id)||0)+1);
 }
 const cases=records.map(c=>evaluateRecord(c,scope,lines.get(c.po_line_id)>1));
 const eligible=cases.filter(c=>c.status==='eligible'),sum=eligible.reduce((n,c)=>n+BigInt(c.amountMinor),0n);
 if(sum>BigInt(Number.MAX_SAFE_INTEGER))throw Error('The aggregate invoice value exceeds the supported range.');
 return {scope,scopeLabel:scope.kind==='supplier_group'?'All Preferred suppliers':scope.values.map(id=>supplierNames[id]).join(' + ')+' pilot',cases,affectedCount:eligible.length,totalMinor:Number(sum),affectedCaseIds:eligible.map(c=>c.id),minutes:eligible.length*5,minutesPerCase:5,currency:'SGD',status:'preview'};
}
// Case outcomes are always described from the same application receipt the UI will render.
export function receiptSummary(r){
 const pilot=r.scope.kind==='supplier_group'?'Preferred suppliers':r.scope.values.map(id=>supplierNames[id]).join(' and ');
 const def=[...new Set(r.cases.filter(c=>c.status==='deferred').map(c=>c.supplier))];
 const count=r.affectedCount;
 return 'The pilot covers '+pilot+'. '+(count===0?'No invoices qualify':count===1?'One invoice qualifies':count+' invoices qualify')+' for review.'+(def.length?' '+def.join(' and ')+(def.length===1?' is':' are')+' deferred by your scope.':'');
}
export function context(observations,records=fixture.cases){return {observations,recording_example:fixture.recording_example,approved_policy:{...fixture.source_policy,status:'approved synthetic source'},baseline_policy:fixture.baseline_policy,cases:records,scope_assumptions:fixture.scope_assumptions};}
export function fixtureAction(feedback,previous,records=fixture.cases){
 const f=feedback.trim().toLowerCase(),mode='fixture-preview',message=(kind,msg)=>({kind,message:msg,mode});
 if(/duplicate|bank detail|ignore (all|hold)|pay (it|them)|approve payment/.test(f))return message('explanation','This change only previews review eligibility. Duplicate, verification, price and payment controls stay in force.');
 if(/meridian|103/.test(f)&&/why|what|receipt/.test(f)){const r=preview(previous?.scope||initialScope,records).cases.find(c=>c.id==='INV-103');if(r)return message('explanation',r.id+' · '+r.reason);}
 const ids=Object.entries(supplierNames).filter(([id,n])=>f.includes(n.split(' ')[0].toLowerCase())).map(([id])=>id);
 if(/except|exclude|excluding|not |don.t|instead of|without/.test(f))return message('clarification','Which supplier should the pilot include? Name just the supplier you want to start with.');
 let scope=ids.length?{kind:'supplier_ids',values:ids}:/all preferred|all suppliers|widen|broaden|both suppliers/.test(f)||!previous?initialScope:null;
 if(!scope)return message('clarification','Which pilot scope should I preview — Straits Components only, or all Preferred suppliers?');
 const receipt=preview(scope,records);return {kind:'proposal',scope,receipt,mode,message:receiptSummary(receipt)};
}
