import Link from 'next/link';
import { resetPassword } from '@/app/auth-actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';

export default async function Page({ searchParams }: { searchParams: Promise<{ info?: string }> }) {
  return (
    <main className="narrow">
      <h1>Mot de passe oublié</h1>
      <Notice q={await searchParams} />
      <form action={resetPassword} className="card stack">
        <label>E-mail<input type="email" name="email" required /></label>
        <Submit>Recevoir un lien</Submit>
      </form>
      <p><Link href="/connexion">Retour</Link></p>
    </main>
  );
}
