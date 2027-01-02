import { receptionId } from './reception.ts';

export const managerEmail = (email: string | null | undefined) => {
 const value = email?.trim().toLowerCase() ?? '';
 return value.length <= 254 && /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/.test(value) && !/[\x00-\x1f\x7f]/.test(value)
  ? value : null;
};
export function receptionMailConfig(address: string | null, env: Readonly<Record<string, string | undefined>> = process.env) {
 const recipient = managerEmail(address);
 const sender=env.RENOV_PV_MAIL_FROM?.trim();
 // A single, exact pilot address: only the verified account of the signing
 // manager can receive this document. Production is hard-disabled.
 if (env.VERCEL_ENV !== 'preview' || env.RENOV_PV_MAIL_ENABLED !== 'manager-only' ||
     !recipient || recipient !== managerEmail(env.RENOV_PV_TEST_MANAGER_EMAIL) ||
     !sender || /[\r\n]/.test(sender) || !env.RESEND_API_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
 return { recipient, sender, key:env.RESEND_API_KEY, serviceKey:env.SUPABASE_SERVICE_ROLE_KEY };
}
type Config=NonNullable<ReturnType<typeof receptionMailConfig>>;
export type DeliveryResult={status:'accepted'|'retryable'|'rejected';provider:string|null};
export async function sendManagerReceptionPdf(config: Config, job: string, receipt: string, pdf: Uint8Array, transport: typeof fetch = fetch): Promise<DeliveryResult> {
 if(!receptionId.test(job)||!receptionId.test(receipt)||pdf.byteLength<5||pdf.byteLength>7_000_000) {
  return {status:'rejected',provider:null};
 }
 try {
  const r=await transport('https://api.resend.com/emails',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(8500),
   headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json','Idempotency-Key':'renov-pv-manager/'+job},
   body:JSON.stringify({
    from:config.sender,to:[config.recipient],subject:'Renov Manager · Réception des travaux signée',
    text:'Bonjour,\n\nLe document signé de réception des travaux est joint à ce message. Cette copie est destinée au compte manager.\n\nRenov Manager',
    attachments:[{filename:'Reception-des-travaux-'+receipt+'.pdf',content:Buffer.from(pdf).toString('base64')}],
   }),
  });
  const result=await r.json().catch(()=>null);
  if(r.ok && typeof result?.id==='string' && result.id.length>0 && result.id.length<=200) {
   return {status:'accepted',provider:result.id};
  }
  if(r.ok || r.status===408 || (r.status===409 && result?.name==='concurrent_idempotent_requests') || r.status===425 || r.status===429 || r.status>=500) {
   return {status:'retryable',provider:null};
  }
  return {status:'rejected',provider:null};
 } catch { return {status:'retryable',provider:null}; }
}
