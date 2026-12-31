import {Tr} from '@/components/Language';
import Link from 'next/link';
import { resetPassword } from '@/app/auth-actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';

export default async function Page({ searchParams }: { searchParams: Promise<{ info?: string }> }) {
  return (
    <main className="narrow">
      <h1><Tr text={"Mot de passe oublié"}/></h1>
      <Notice q={await searchParams} />
      <form action={resetPassword} className="card stack">
        <label><Tr text={"E-mail"}/><input type="email" name="email" required /></label>
        <Submit>Recevoir un lien</Submit>
      </form>
      <p><Link href="/connexion"><Tr text={"Retour"}/></Link></p>
    </main>
  );
}
