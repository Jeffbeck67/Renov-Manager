import {Tr} from '@/components/Language';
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
      <h1><Tr text={"Connexion"}/></h1>
      <Notice q={q} />
      <form action={signIn} className="card stack">
        <input type="hidden" name="next" value={next} />
        <label><Tr text={"E-mail"}/><input type="email" name="email" required autoComplete="email" /></label>
        <label><Tr text={"Mot de passe"}/><input type="password" name="password" required autoComplete="current-password" /></label>
        <Submit><Tr text={"Se connecter"}/></Submit>
      </form>
      <p><Link href={`/inscription?next=${encodeURIComponent(next)}`}><Tr text={"Créer un compte"}/></Link> · <Link href="/mot-de-passe"><Tr text={"Mot de passe oublié"}/></Link></p>
    </main>
  );
}
