'use server';
import { redirect } from 'next/navigation';
import { fail, str } from '@/lib/form';
import { safePath } from '@/lib/safe-path';
import { SITE_URL } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';

export async function signIn(f: FormData) {
  const supabase = await createClient();
  const next = safePath(f.get('next'));
  const { error } = await supabase.auth.signInWithPassword({ email: str(f, 'email'), password: String(f.get('password')) });
  if (error) redirect(`/connexion?next=${encodeURIComponent(next)}&erreur=${encodeURIComponent('E-mail ou mot de passe incorrect, ou adresse non confirmée.')}`);
  redirect(next);
}

export async function signUp(f: FormData) {
  const supabase = await createClient();
  const next = safePath(f.get('next'));
  const { data, error } = await supabase.auth.signUp({
    email: str(f, 'email'),
    password: String(f.get('password')),
    options: { data: { full_name: str(f, 'full_name') }, emailRedirectTo: `${SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error) redirect('/inscription?'+new URLSearchParams({next,erreur:error.message}).toString());
  if (data.session) redirect(next);
  redirect('/connexion?'+new URLSearchParams({next,info:'Consultez votre messagerie pour confirmer votre adresse. Si vous avez déjà un compte, connectez-vous. Conservez votre lien d’invitation.'}).toString());
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/connexion');
}

export async function resetPassword(f: FormData) {
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(str(f, 'email'), { redirectTo: `${SITE_URL}/auth/confirm?next=/nouveau-mot-de-passe` });
  redirect('/mot-de-passe?info=' + encodeURIComponent('Si ce compte existe, un lien vient d’être envoyé.'));
}

export async function updatePassword(f: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: String(f.get('password')) });
  if (error) fail('/nouveau-mot-de-passe', error.message);
  redirect('/');
}
