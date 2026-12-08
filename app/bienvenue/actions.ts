'use server';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { check, fail, str } from '@/lib/form';

export async function createCompany(f: FormData) {
  const { supabase } = await getSession();
  check(await supabase.rpc('create_company', { p_name: str(f, 'name') }), '/bienvenue');
  redirect('/');
}

export async function acceptInvitation(f: FormData) {
  const { supabase } = await getSession();
  const token = str(f, 'token');
  if (!/^[0-9a-f-]{36}$/i.test(token)) fail('/bienvenue', 'Invitation invalide.');
  check(await supabase.rpc('accept_invitation', { p_token: token }), `/invitation/${token}`);
  redirect('/');
}
