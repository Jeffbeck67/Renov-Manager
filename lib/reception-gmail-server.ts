import { createClient as adminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { gmailConfig, type GmailConfig, sealSecret, unsealSecret } from '@/lib/reception-gmail';

export function mailAdmin(config:{serviceKey:string}) {
 return adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,config.serviceKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export async function pilotGmailManager() {
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user?.email_confirmed_at)return null;
 const config=gmailConfig(user.email);
 if(!config)return null;
 const membership=await db.from('memberships').select('workspace_id').eq('user_id',user.id)
   .eq('role','manager').eq('active',true).limit(1).maybeSingle();
 if(membership.error||!membership.data)return null;
 return {user,config};
}
const associated=(manager:string,c:GmailConfig)=>'gmail-refresh:'+manager+':'+c.recipient+':'+c.clientId;
export async function saveGmailConnection(config:GmailConfig,manager:string,refresh:string){
 const {error}=await mailAdmin(config).from('reception_gmail_connections').upsert({manager_id:manager,email:config.recipient,
  encrypted_refresh_token:sealSecret(refresh,config.key,associated(manager,config)),connected_at:new Date().toISOString()},{onConflict:'manager_id'});
 return !error;
}
export async function readGmailConnection(config:GmailConfig,manager:string){
 const {data,error}=await mailAdmin(config).from('reception_gmail_connections').select('encrypted_refresh_token')
  .eq('manager_id',manager).eq('email',config.recipient).maybeSingle();
 if(error||!data)return null;
 return unsealSecret(data.encrypted_refresh_token,config.key,associated(manager,config));
}
export async function removeGmailConnection(config:GmailConfig,manager:string,revoke=false){
 const token=revoke?await readGmailConnection(config,manager):null;
 const {error}=await mailAdmin(config).from('reception_gmail_connections').delete().eq('manager_id',manager).eq('email',config.recipient);
 if(!error&&token)await fetch('https://oauth2.googleapis.com/revoke',{
  method:'POST',body:new URLSearchParams({token}),redirect:'error',signal:AbortSignal.timeout(6000),
 }).catch(()=>null);
 return !error;
}
