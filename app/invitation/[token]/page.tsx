import {Tr} from '@/components/Language';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { createClient } from '@/lib/supabase/server';
import {isInvitationToken} from '@/lib/invitation-token';
export const metadata={robots:{index:false,follow:false},referrer:'no-referrer' as const};
async function accept(f:FormData){'use server';const token=f.get('token');if(!isInvitationToken(token))redirect('/connexion?erreur=Invitation+invalide');const path='/invitation/'+token;const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion?next='+encodeURIComponent(path));const r=await db.rpc('accept_artisan_invite_token',{p_token:token});if(r.error)redirect(path+'?erreur='+encodeURIComponent(r.error.message));redirect(r.data==='manager'?'/':'/interventions');}
async function switchAccount(f:FormData){'use server';const token=f.get('token');const db=await createClient();await db.auth.signOut();redirect('/connexion'+(isInvitationToken(token)?'?next='+encodeURIComponent('/invitation/'+token):''));}
export default async function Page({params,searchParams}:{params:Promise<{token:string}>;searchParams:Promise<{erreur?:string}>}){
 const {token}=await params;const q=await searchParams;if(!isInvitationToken(token))return <main className="narrow"><h1><Tr text={"Invitation invalide"}/></h1><p><Tr text={"Demandez un nouveau lien à votre Manager."}/></p><Link href="/connexion"><Tr text={"Connexion"}/></Link></main>;
 const db=await createClient();const {data:{user}}=await db.auth.getUser();const next=encodeURIComponent('/invitation/'+token);
 return <main className="narrow"><h1><Tr text={"Bienvenue dans votre équipe !"}/></h1><p><Tr text={"Renov Manager · Invitation personnelle"}/></p><Notice q={q}/>{user?<div className="card stack"><p><Tr text={"Vous êtes connecté avec"}/> <strong>{user.email}</strong>.</p><p><Tr text={"Vérifiez que cette adresse correspond à celle invitée. Le rôle défini par votre Manager sera attribué lors de l’acceptation."}/></p><form action={accept}><input type="hidden" name="token" value={token}/><Submit><Tr text={"Rejoindre l’équipe"}/></Submit></form><form action={switchAccount}><input type="hidden" name="token" value={token}/><Submit className="secondary"><Tr text={"Utiliser un autre compte"}/></Submit></form></div>:<div className="card stack"><p><Tr text={"Créez un compte ou connectez-vous avec l’adresse e-mail à laquelle le Manager a associé l’invitation. Une confirmation de cette adresse est obligatoire."}/></p><Link className="button" href={'/inscription?next='+next}><Tr text={"Créer mon compte"}/></Link><Link href={'/connexion?next='+next}><Tr text={"J’ai déjà un compte"}/></Link><p className="muted"><Tr text={"Le lien est personnel et valable sept jours. Le rôle est déterminé par le Manager, pas par l’utilisateur."}/></p></div>}</main>;
}
