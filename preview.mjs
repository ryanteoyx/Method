import { readFileSync } from 'node:fs';
export const fixture=JSON.parse(readFileSync(new URL('./data/fixtures.json',import.meta.url)));
export const initialScope={kind:'supplier_group',values:['Preferred']};
export const supplierNames=Object.fromEntries(fixture.cases.map(c=>[c.supplier_id,c.supplier_name]));
export function normalizeScope(s){
 if(s?.kind==='supplier_group' && s.values?.length===1 && s.values[0]==='Preferred')return structuredClone(initialScope);
 if(s?.kind==='supplier_ids'&&Array.isArray(s.values)&&s.values.length>0&&s.values.length<=5&&s.values.every(id=>Object.hasOwn(supplierNames,id)))return {kind:s.kind,values:[...new Set(s.values)].sort()};
 throw Error('Unknown pilot scope. Choose a supplier in this queue or all Preferred suppliers.');
}
export function evaluate(c,scope){
 const amountMinor=c.invoice_qty*c.invoice_unit_price_minor;
 const base={id:c.case_id,supplier:c.supplier_name,supplierId:c.supplier_id,amountMinor,ordered:c.order_qty,accepted:c.accepted_qty,billed:c.invoice_qty};
 const result=(status,reason)=>({...base,status,reason});
 if(c.completed)return result('completed','Completed invoice; history is unchanged.');
 if(c.duplicate)return result('held','Duplicate control remains in force.');
 if(c.supplier_verification_required)return result('held','Supplier verification is still required.');
 if(c.invoice_unit_price_minor!==c.po_unit_price_minor)return result('held','Invoice unit price differs from the purchase order.');
 if(c.accepted_qty-c.allocated_to_other_invoices_qty<c.invoice_qty)return result('held',c.accepted_qty===0?'No accepted delivery on record.':'Accepted, unallocated quantity does not cover the invoice.');
 if(c.supplier_group!=='Preferred'||!c.separately_invoiced)return result('held','The full-order receipt rule still applies.');
 if(c.accepted_qty>=c.order_qty)return result('unchanged','Full receipt already satisfies the baseline rule.');
 if(scope.kind==='supplier_ids'&&!scope.values.includes(c.supplier_id))return result('deferred','Deferred by your scope. The wider policy still applies.');
 return result('eligible',c.accepted_qty+' accepted; '+c.invoice_qty+' billed at the agreed price.');
}
export function preview(input){
 const scope=normalizeScope(input),cases=fixture.cases.map(c=>evaluate(c,scope)),eligible=cases.filter(c=>c.status==='eligible');
 return {scope,scopeLabel:scope.kind==='supplier_group'?'All Preferred suppliers':scope.values.map(id=>supplierNames[id]).join(' + ')+' pilot',cases,affectedCount:eligible.length,totalMinor:eligible.reduce((v,c)=>v+c.amountMinor,0),affectedCaseIds:eligible.map(c=>c.id),minutes:eligible.length*5,minutesPerCase:5,currency:'SGD',status:'preview'};
}
export function context(observations){return {observations,recording_example:fixture.recording_example,approved_policy:{...fixture.source_policy,status:'approved synthetic source'},baseline_policy:fixture.baseline_policy,cases:fixture.cases,scope_assumptions:fixture.scope_assumptions};}
export function fixtureAction(feedback,previous){
 const f=feedback.trim().toLowerCase(),mode='fixture-preview',message=(kind,msg)=>({kind,message:msg,mode});
 if(/duplicate|bank detail|ignore (all|hold)|pay (it|them)|approve payment/.test(f))return message('explanation','This change only previews review eligibility. Duplicate, verification, price and payment controls stay in force.');
 if(/third|meridian|103/.test(f)&&/why|what|receipt/.test(f))return message('explanation','INV-103 has 20 units billed and no accepted delivery. A narrower or wider pilot cannot clear that hold.');
 const ids=Object.entries(supplierNames).filter(([id,n])=>f.includes(n.split(' ')[0].toLowerCase())).map(([id])=>id);
 if(/except|exclude|excluding|not |don.t|instead of|without/.test(f))return message('clarification','Which supplier should the pilot include? Name just the supplier you want to start with.');
 let scope=ids.length?{kind:'supplier_ids',values:ids}:/all preferred|all suppliers|widen|broaden|both suppliers/.test(f)||!previous?initialScope:null;
 if(!scope)return message('clarification','Which pilot scope should I preview — Straits Components only, or all Preferred suppliers?');
 const receipt=preview(scope);return {kind:'proposal',scope,receipt,mode,message:!previous?'Two pending invoices are held by the full-order rule even though the billed quantities have been accepted.':scope.kind==='supplier_ids'?'The pilot now covers '+scope.values.map(i=>supplierNames[i]).join(' and ')+'. The approved supplier policy stays unchanged.':'The pilot now covers all Preferred suppliers. Existing controls stay in force.'};
}
