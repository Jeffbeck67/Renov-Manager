import { redirect } from 'next/navigation';
import { signOut } from '@/app/auth-actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { getSession } from '@/lib/auth';
import { createCompany } from './actions';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { profile } = await getSession();
  if (profile.company_id) redirect('/');
  return (
    <main className="narrow">
      <h1>Bienvenue</h1>
      <Notice q={await searchParams} />
      <form action={createCompany} className="card stack">
        <h2>Créer mon entreprise</h2>
        <label>Nom de l’entreprise<input name="name" required maxLength={200} /></label>
        <Submit>Créer</Submit>
      </form>
      <p className="muted">Vous rejoignez une entreprise existante ? Ouvrez le lien d’invitation envoyé par votre manager.</p>
      <form action={signOut}><button className="secondary">Se déconnecter</button></form>
    </main>
  );
}
