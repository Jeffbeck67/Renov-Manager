import { signOut } from '@/app/auth-actions';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
export default async function AppLayout({children}:{children:React.ReactNode}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');
 return <div className="rm-shell"><main className="rm-main">{children}</main><footer className="rm-footer"><span>RENOV MANAGER · Version 0.1</span><span>{user.email}</span><form action={signOut}><button className="secondary">Déconnexion</button></form></footer></div>;
}
