import {Tr} from '@/components/Language';
import Link from 'next/link';
import { signUp } from '@/app/auth-actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { safePath } from '@/lib/safe-path';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; next?: string }> }) {
  const q = await searchParams;
  const next = safePath(q.next);
  return (
    <main className="narrow">
      <h1><Tr text={"Créer un compte"}/></h1>
      <Notice q={q} />
      <form action={signUp} className="card stack">
        <input type="hidden" name="next" value={next} />
        <label><Tr text={"Nom complet"}/><input name="full_name" required autoComplete="name" /></label>
        <label><Tr text={"E-mail"}/><input type="email" name="email" required autoComplete="email" /></label>
        <label><Tr text={"Mot de passe (8 caractères minimum)"}/><input type="password" name="password" minLength={8} required autoComplete="new-password" /></label>
        <Submit><Tr text={"S’inscrire"}/></Submit>
      </form>
      <p><Link href={`/connexion?next=${encodeURIComponent(next)}`}><Tr text={"J’ai déjà un compte"}/></Link></p>
    </main>
  );
}
