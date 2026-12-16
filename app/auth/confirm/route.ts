import { NextResponse, type NextRequest } from 'next/server';
import { safePath } from '@/lib/safe-path';
import { SITE_URL } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const next = safePath(request.nextUrl.searchParams.get('next'));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, SITE_URL));
  }
  const url = new URL('/connexion', SITE_URL);
  url.searchParams.set('next', next);
  url.searchParams.set('erreur', 'Lien invalide ou expiré. Essayez de vous connecter.');
  return NextResponse.redirect(url);
}
