import Link from 'next/link';
import { signIn } from '@/app/auth-actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { safePath } from '@/lib/safe-path';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; info?: string; next?: string }> }) {
  const q = await searchParams;
  const next = safePath(q.next);
  return (
    <main className="narrow">
      <h1>Connexion</h1>
      <Notice q={q} />
      <form action={signIn} className="card stack">
        <input type="hidden" name="next" value={next} />
        <label>E-mail<input type="email" name="email" required autoComplete="email" /></label>
        <label>Mot de passe<input type="password" name="password" required autoComplete="current-password" /></label>
        <Submit>Se connecter</Submit>
      </form>
      <p><Link href={`/inscription?next=${encodeURIComponent(next)}`}>Créer un compte</Link> · <Link href="/mot-de-passe">Mot de passe oublié</Link></p>
    </main>
  );
}
