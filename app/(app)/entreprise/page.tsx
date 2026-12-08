import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { requireManager } from '@/lib/auth';
import { updateCompany } from '../actions';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { supabase, profile } = await requireManager();
  const { data: c } = await supabase.from('companies').select('*').eq('id', profile.company_id).single();
  return (
    <>
      <h1>Entreprise</h1>
      <Notice q={await searchParams} />
      <form action={updateCompany} className="card stack">
        <p className="muted">Ces informations figurent sur les devis et les PV de réception.</p>
        <label>Nom<input name="name" required defaultValue={c.name} /></label>
        <label>Adresse<input name="address" defaultValue={c.address ?? ''} /></label>
        <label>Immatriculation (SIRET, n° de TVA…)<input name="registration" defaultValue={c.registration ?? ''} /></label>
        <label>Téléphone<input name="phone" defaultValue={c.phone ?? ''} /></label>
        <label>E-mail<input type="email" name="email" defaultValue={c.email ?? ''} /></label>
        <Submit>Enregistrer</Submit>
      </form>
    </>
  );
}
