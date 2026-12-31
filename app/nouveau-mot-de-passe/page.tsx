import {Tr} from '@/components/Language';
import { updatePassword } from '@/app/auth-actions';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  return (
    <main className="narrow">
      <h1><Tr text={"Nouveau mot de passe"}/></h1>
      <Notice q={await searchParams} />
      <form action={updatePassword} className="card stack">
        <label><Tr text={"Mot de passe"}/><input type="password" name="password" minLength={8} required autoComplete="new-password" /></label>
        <Submit><Tr text={"Enregistrer"}/></Submit>
      </form>
    </main>
  );
}
