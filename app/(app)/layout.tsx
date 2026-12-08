import Link from 'next/link';
import { signOut } from '@/app/auth-actions';
import { requireCompany } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { isManager } = await requireCompany();
  return (
    <>
      <header className="top">
        <nav>
          <Link href="/"><strong>Chantiers</strong></Link>
          <Link href="/equipe">Équipe</Link>
          {isManager && <Link href="/entreprise">Entreprise</Link>}
          <Link href="/profil">Profil</Link>
          <form action={signOut}><button>Déconnexion</button></form>
        </nav>
      </header>
      <main>{children}</main>
    </>
  );
}
