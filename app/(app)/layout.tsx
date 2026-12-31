import {Tr} from '@/components/Language';
import { switchViewMode } from './mode-simple/actions';
import { wantsSimpleMode } from '@/lib/view-mode';
import { signOut } from '@/app/auth-actions';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
export default async function AppLayout({children}:{children:React.ReactNode}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');
 const simple=await wantsSimpleMode(user.id);
 return <div className="rm-shell"><div className="rm-mode-switch"><form action={switchViewMode}><input type="hidden" name="mode" value={simple?'complete':'simple'}/><button className="secondary"><Tr text={simple?'Mode complet':'Mode simple'}/></button></form></div><main className="rm-main">{children}</main><footer className="rm-footer"><span>RENOV MANAGER · Version 0.1</span><span>{user.email}</span><form action={signOut}><button className="secondary"><Tr text={"Déconnexion"}/></button></form></footer></div>;
}
