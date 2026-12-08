import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from './supabase/server';

export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/connexion');
  const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (error) throw new Error(`Profil illisible : ${error.message}`);
  return { supabase, user, profile };
});

export async function requireCompany() {
  const session = await getSession();
  if (!session.profile.company_id) redirect('/bienvenue');
  return { ...session, isManager: session.profile.role === 'manager' };
}

export async function requireManager() {
  const session = await requireCompany();
  if (!session.isManager) redirect('/');
  return session;
}
