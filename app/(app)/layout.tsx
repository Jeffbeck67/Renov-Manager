import {preferredWorkspace,chooseWorkspace} from '@/lib/workspace';
import Link from 'next/link';
import {Tr} from '@/components/Language';
import { switchViewMode } from './mode-simple/actions';
import { wantsSimpleMode } from '@/lib/view-mode';
import { signOut } from '@/app/auth-actions';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
export default async function AppLayout({children}:{children:React.ReactNode}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');
 const simple=await wantsSimpleMode(user.id);
 const {data:managed}=await db.from('memberships').select('workspace_id')
   .eq('user_id',user.id).eq('role','manager').eq('active',true).order('workspace_id');
 const chosen=await preferredWorkspace(user.id);
 const manager=managed?.find(row=>!chosen||row.workspace_id===chosen);
 const options=(managed?.length??0)>1||(!manager&&chosen)
   ?(await db.from('workspaces').select('id,name').in('id',managed?.map(x=>x.workspace_id)??[]).order('name')).data:null;
 return <div className="rm-shell"><div className="rm-mode-switch"> {(options?.length||(!manager&&chosen))?<form action={chooseWorkspace} className="workspace-picker">
   <select aria-label="Espace / مساحة العمل" name="workspace" defaultValue={manager?.workspace_id??''}>
     {!manager&&<option value="">Choisir un espace / اختر مساحة</option>}
     {options?.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
   </select><button className="secondary"><Tr text="Changer d’espace"/></button>
 </form>:null}{manager&&<Link className="button secondary" href="/?view=projects"><Tr text="Mes chantiers"/></Link>}{manager&&<Link className="button secondary" href="/assistant" style={{marginInlineEnd:8}}>🎙 <Tr text="Assistant vocal"/></Link>}<form action={switchViewMode}><input type="hidden" name="mode" value={simple?'complete':'simple'}/><button className="secondary"><Tr text={simple?'Mode complet':'Mode simple'}/></button></form></div><main className="rm-main">{children}</main><footer className="rm-footer"><span>RENOV MANAGER · Version 4.3</span><span>{user.email}</span><form action={signOut}><button className="secondary"><Tr text={"Déconnexion"}/></button></form></footer></div>;
}
