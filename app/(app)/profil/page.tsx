import Link from 'next/link';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { requireCompany } from '@/lib/auth';
import { ROLE } from '@/lib/labels';
import { updateProfile } from '../actions';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { profile } = await requireCompany();
  return (
    <>
      <h1>Mon profil</h1>
      <Notice q={await searchParams} />
      <form action={updateProfile} className="card stack">
        <p className="muted">{profile.email} · {ROLE[profile.role as keyof typeof ROLE]}</p>
        <label>Nom complet<input name="full_name" required defaultValue={profile.full_name} /></label>
        <Submit>Enregistrer</Submit>
      </form>
      <p><Link href="/nouveau-mot-de-passe">Changer mon mot de passe</Link></p>
    </>
  );
}
