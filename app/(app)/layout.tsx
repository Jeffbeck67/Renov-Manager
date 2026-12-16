import Link from 'next/link';
import { signOut } from '@/app/auth-actions';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/connexion');
  return <><header className="top"><nav><Link href="/"><strong>Renov Manager 0.1</strong></Link><form action={signOut}><button>Déconnexion</button></form></nav></header><main>{children}</main></>;
}
