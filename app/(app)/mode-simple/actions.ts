'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { viewModeCookie } from '@/lib/view-mode';

export async function switchViewMode(data: FormData) {
  const next = data.get('mode');
  if (next !== 'simple' && next !== 'complete') redirect('/');
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/connexion');
  (await cookies()).set(viewModeCookie(user.id), next, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax',
    path: '/', maxAge: 365 * 24 * 3600,
  });
  redirect(next === 'simple' ? '/mode-simple' : '/');
}
