import { createClient } from '@/lib/supabase/server';
import { makeSignedReceptionPdf } from '@/lib/reception-pdf';
import { receptionMailConfig, sendManagerReceptionPdf } from '@/lib/reception-email';
import { gmailConfig, refreshGoogleToken, sendGmailReceptionPdf } from '@/lib/reception-gmail';
import { mailAdmin, readGmailConnection, removeGmailConnection } from '@/lib/reception-gmail-server';
import { receptionId, type SignedReceipt } from '@/lib/reception';

export type DeliveryRow = {
 recipient:string; status:'queued'|'sending'|'accepted'|'retryable'|'rejected'|'uncertain'; transport:'resend'|'gmail';
 attempts:number; first_attempt_at:string|null; last_attempt_at:string|null; accepted_at:string|null;
};

export async function receptionDeliveryMode(user:{id:string;email?:string;email_confirmed_at?:string}) {
 if(!user.email_confirmed_at)return null;
 const gmail=gmailConfig(user.email);
 if(gmail&&await readGmailConnection(gmail,user.id))return {recipient:gmail.recipient,transport:'gmail' as const};
 const resend=receptionMailConfig(user.email??null);
 return resend?{recipient:resend.recipient,transport:'resend' as const}:null;
}

export async function deliverToSigningManager(id: string) {
 if(!receptionId.test(id)) return;
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user?.email_confirmed_at) return;
 const gmail=gmailConfig(user.email), resend=receptionMailConfig(user.email??null), config=gmail??resend;
 if(!config) return;
 const {data,error}=await db.from('reception_signed_records')
  .select('reception_id,signed_at,outcome,signatory_client,signatory_manager,client_signature,manager_signature,snapshot,content_hash,signed_by')
  .eq('reception_id',id).eq('signed_by',user.id).maybeSingle();
 if(error||!data) return;
 let token: string|null=null;
 if(gmail){
  const refresh=await readGmailConnection(gmail,user.id);
  if(!refresh)return;
  const refreshed=await refreshGoogleToken(gmail,refresh);
  if(refreshed.reconnect)await removeGmailConnection(gmail,user.id);
  if(!refreshed.access)return;
  token=refreshed.access;
 }
 const pdf=await makeSignedReceptionPdf(data as SignedReceipt);
 const admin=mailAdmin(config);
 const claim=await admin.rpc(gmail?'claim_reception_gmail':'claim_reception_manager_email',{
   p_reception:id,p_manager:user.id,p_expected_recipient:config.recipient,
 }).maybeSingle();
 const job=claim.data as {job_id:string;job_lease:string;destination:string}|null;
 if(claim.error||!job||job.destination!==config.recipient) return;
 const result=gmail&&token
  ? await sendGmailReceptionPdf(gmail.recipient,token,job.job_id,id,pdf)
  : resend ? await sendManagerReceptionPdf(resend,job.job_id,id,pdf) : null;
 if(result)await admin.rpc('finish_reception_manager_email',{p_job:job.job_id,p_lease:job.job_lease,p_status:result.status,p_provider:result.provider});
}
