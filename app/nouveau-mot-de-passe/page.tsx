import { updatePassword } from '@/app/auth-actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  return (
    <main className="narrow">
      <h1>Nouveau mot de passe</h1>
      <Notice q={await searchParams} />
      <form action={updatePassword} className="card stack">
        <label>Mot de passe<input type="password" name="password" minLength={8} required autoComplete="new-password" /></label>
        <Submit>Enregistrer</Submit>
      </form>
    </main>
  );
}
