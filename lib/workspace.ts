import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {cache} from 'react';
import {createClient} from './supabase/server';
import {isProjectId} from './renov-ai-plan';

const cookieName=(userId:string)=>'renov_workspace_'+userId;
type Client=Awaited<ReturnType<typeof createClient>>;
export const preferredWorkspace=cache(async(userId:string)=>(await cookies()).get(cookieName(userId))?.value);
export async function managerMembership(db:Client,userId:string) {
  const selected=await preferredWorkspace(userId);
  const q=db.from('memberships').select('workspace_id').eq('user_id',userId).eq('role','manager').eq('active',true);
  // A revoked selection must never redirect a write to a different workspace.
  if(selected&&isProjectId(selected))return q.eq('workspace_id',selected).maybeSingle();
  return q.order('workspace_id').limit(1).maybeSingle();
}
export async function chooseWorkspace(form:FormData) {
  'use server';
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect('/connexion');
  const target=form.get('workspace');
  const jar=await cookies(),key=cookieName(user.id);
  if(target===''){jar.delete(key);redirect('/');}
  if(!isProjectId(target))redirect('/');
  const {data,error}=await db.from('memberships').select('workspace_id').eq('user_id',user.id)
    .eq('role','manager').eq('active',true).eq('workspace_id',target).maybeSingle();
  if(!error&&data)jar.set(key,target,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:31536000});
  redirect('/');
}
