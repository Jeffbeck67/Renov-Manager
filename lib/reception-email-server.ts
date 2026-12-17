import { createClient as adminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { makeSignedReceptionPdf } from '@/lib/reception-pdf';
import { receptionMailConfig, sendManagerReceptionPdf } from '@/lib/reception-email';
import { receptionId, type SignedReceipt } from '@/lib/reception';

export type DeliveryRow = {
 recipient:string; status:'queued'|'sending'|'accepted'|'retryable'|'rejected';
 attempts:number; first_attempt_at:string|null; last_attempt_at:string|null; accepted_at:string|null;
};

export async function deliverToSigningManager(id: string) {
 if(!receptionId.test(id)) return;
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user?.email_confirmed_at) return;
 const config=receptionMailConfig(user.email??null);
 if(!config) return;
 const {data,error}=await db.from('reception_signed_records')
  .select('reception_id,signed_at,outcome,signatory_client,signatory_manager,client_signature,manager_signature,snapshot,content_hash,signed_by')
  .eq('reception_id',id).eq('signed_by',user.id).maybeSingle();
 if(error||!data) return;
 const pdf=await makeSignedReceptionPdf(data as SignedReceipt);
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,config.serviceKey,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
 });
 const claim=await admin.rpc('claim_reception_manager_email',{p_reception:id,p_manager:user.id,p_expected_recipient:config.recipient}).maybeSingle();
 const job=claim.data as {job_id:string;job_lease:string;destination:string}|null;
 if(claim.error||!job||job.destination!==config.recipient) return;
 const result=await sendManagerReceptionPdf(config,job.job_id,id,pdf);
 await admin.rpc('finish_reception_manager_email',{p_job:job.job_id,p_lease:job.job_lease,p_status:result.status,p_provider:result.provider});
}
