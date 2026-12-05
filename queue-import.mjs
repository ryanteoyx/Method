import {supplierNames} from './preview.mjs';
const err=msg=>{throw Object.assign(Error(msg),{http:422})};
export function importQueue(q){
 if(!q||typeof q.name!=='string'||q.name.length>100||!Array.isArray(q.rows)||q.rows.length<1||q.rows.length>100)err('Choose a queue with 1–100 rows.');
 const ids=new Set();const records=q.rows.map((a,i)=>{
  if(!Array.isArray(a)||a.length!==15||a.some(v=>typeof v!=='string'||v.length>120))err('Invalid invoice row '+(i+1)+'.');
  const [id,supplier,po,ordered,accepted,allocated,billed,price,poprice,value,group,partial,duplicate,verify,completed]=a;
  if(!/^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,63}$/.test(id)||ids.has(id)||id==='INV-100')err('Use unique pending invoice IDs. The historical INV-100 cannot be included.');ids.add(id);
  const sid=Object.keys(supplierNames).find(k=>supplierNames[k].toLowerCase()===supplier.toLowerCase());if(!sid)err('Unrecognized supplier in '+id+'. Use a supplier from the sample master.');
  const num=(s,money=false)=>{if(!s)return null;if(!(money?/^\d+(\.\d{1,2})?$/:/^\d+$/).test(s))err('Invalid '+(money?'SGD amount':'quantity')+' in '+id+'.');const n=Math.round(Number(s)*(money?100:1));if(!Number.isSafeInteger(n)||n>1e12)err('Number outside supported range.');return n};
  const flag=s=>s===''?null:/^(yes|true|1)$/i.test(s)?true:/^(no|false|0)$/i.test(s)?false:err('Use Yes or No for controls in '+id+'.');
  return {case_id:id,supplier_id:sid,supplier_name:supplierNames[sid],po_line_id:po,currency:'SGD',order_qty:num(ordered),accepted_qty:num(accepted),allocated_to_other_invoices_qty:num(allocated),invoice_qty:num(billed),invoice_unit_price_minor:num(price,true),po_unit_price_minor:num(poprice,true),invoice_amount_minor:num(value,true),supplier_group:group,separately_invoiced:flag(partial),duplicate:flag(duplicate),supplier_verification_required:flag(verify),completed:flag(completed)};
 });
 return {records,source:{name:q.name,count:records.length}};
}
