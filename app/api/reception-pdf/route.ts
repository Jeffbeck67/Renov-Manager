import {createClient} from '@/lib/supabase/server';
import {managerMembership} from '@/lib/workspace';
import {receptionId,receptionOutcomes,type SignedReceipt,type ReceiptSnapshot} from '@/lib/reception';
import {makeDraftReceptionPdf,makeSignedReceptionPdf} from '@/lib/reception-pdf';

export const runtime='nodejs';
const failure=(status:number)=>new Response('Réception indisponible',{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request){
 const params=new URL(request.url).searchParams,id=params.get('id')??'';
 if(!receptionId.test(id))return failure(404);
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)return failure(401);
 const {data:m}=await managerMembership(db,user.id);
 if(!m)return failure(403);
 const w=m.workspace_id;
 const {data,error}=await db.from('reception_signed_records')
  .select('reception_id,signed_at,outcome,signatory_client,signatory_manager,client_signature,manager_signature,snapshot,content_hash')
  .eq('workspace_id',w).eq('reception_id',id).maybeSingle();
 if(error)return failure(503);
 const draft=params.has('draft');
 if(draft&&data)return failure(409);
 let pdf:Uint8Array<ArrayBuffer>;
 if(draft){
  const result=await db.rpc('reception_signing_preview',{p_reception:id});
  const preview=result.data as {hash:string;data:ReceiptSnapshot}|null;
  if(result.error||preview?.data?.workspace_id!==w||!preview)return failure(404);
  if(params.get('draft')!==preview.hash)return failure(409);
  const outcome=params.get('decision')||undefined;
  const open=preview.data.reserves.some(x=>!x.resolved_at);
  if(outcome&&(!Object.hasOwn(receptionOutcomes,outcome)||(outcome!=='refused'&&open!==(outcome==='reserved'))))return failure(400);
  pdf=await makeDraftReceptionPdf(preview.data,outcome as SignedReceipt['outcome']|undefined);
 }else{
  if(!data)return failure(404);
  pdf=await makeSignedReceptionPdf(data as SignedReceipt);
 }
 const disposition=params.get('inline')==='1'?'inline':'attachment';
 return new Response(pdf,{headers:{'Content-Type':'application/pdf',
  'Content-Disposition':disposition+'; filename="Reception-des-travaux-'+(draft?'brouillon-':'signee-')+id+'.pdf"',
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
