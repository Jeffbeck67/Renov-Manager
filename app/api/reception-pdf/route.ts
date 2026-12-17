import { createClient } from '@/lib/supabase/server';
import { receptionId, type SignedReceipt } from '@/lib/reception';
import { makeSignedReceptionPdf } from '@/lib/reception-pdf';

export const runtime='nodejs';
export async function GET(request: Request) {
 const id = new URL(request.url).searchParams.get('id') ?? '';
 if (!receptionId.test(id)) return new Response('PV inaccessible', {status:404});
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)return new Response('Connexion requise',{status:401});
 const {data,error}=await db.from('reception_signed_records').select('reception_id,signed_at,outcome,signatory_client,signatory_manager,client_signature,manager_signature,snapshot,content_hash').eq('reception_id',id).maybeSingle();
 if(error||!data)return new Response('PV inaccessible',{status:404});
 const pdf=await makeSignedReceptionPdf(data as SignedReceipt);
 const body=pdf.buffer;
 return new Response(body,{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="PV-reception-${id}.pdf"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
