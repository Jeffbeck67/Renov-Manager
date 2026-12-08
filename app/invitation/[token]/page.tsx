import Link from 'next/link';
import { acceptInvitation } from '@/app/bienvenue/actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { createClient } from '@/lib/supabase/server';

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const next = encodeURIComponent(`/invitation/${token}`);
  return (
    <main className="narrow">
      <h1>Invitation</h1>
      <Notice q={await searchParams} />
      {user ? (
        <form action={acceptInvitation} className="card stack">
          <input type="hidden" name="token" value={token} />
          <p>Connecté en tant que <strong>{user.email}</strong>.</p>
          <Submit>Rejoindre l’entreprise</Submit>
        </form>
      ) : (
        <div className="card stack">
          <p>Créez un compte (ou connectez-vous) avec l’adresse e-mail qui a été invitée.</p>
          <Link className="button" href={`/inscription?next=${next}`}>Créer un compte</Link>
          <Link href={`/connexion?next=${next}`}>J’ai déjà un compte</Link>
        </div>
      )}
    </main>
  );
}
