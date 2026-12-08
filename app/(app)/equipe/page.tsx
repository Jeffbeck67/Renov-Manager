import { Delete } from '@/components/Delete';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { requireCompany } from '@/lib/auth';
import { getMembers } from '@/lib/data';
import { fmtDate, ROLE } from '@/lib/labels';
import { SITE_URL } from '@/lib/supabase/env';
import { invite, removeMember, setRole } from '../actions';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { supabase, user, profile, isManager } = await requireCompany();
  const members = await getMembers(supabase, profile.company_id);
  const { data: invitations } = isManager
    ? await supabase.from('invitations').select('*').is('accepted_at', null).order('created_at', { ascending: false })
    : { data: [] };
  return (
    <>
      <h1>Équipe</h1>
      <Notice q={await searchParams} />
      <section className="card">
        <ul className="list">
          {members.map((m) => (
            <li key={m.id}>
              <span><strong>{m.name}</strong><br /><span className="muted">{m.email} · {ROLE[m.role as keyof typeof ROLE]}</span></span>
              {isManager && m.id !== user.id && (
                <span className="row">
                  <form action={setRole}>
                    <input type="hidden" name="user_id" value={m.id} />
                    <input type="hidden" name="role" value={m.role === 'manager' ? 'worker' : 'manager'} />
                    <Submit className="secondary">Passer {m.role === 'manager' ? 'intervenant' : 'manager'}</Submit>
                  </form>
                  <form action={removeMember}>
                    <input type="hidden" name="user_id" value={m.id} />
                    <Submit className="link" confirm={`Retirer ${m.name} de l’entreprise ?`}>Retirer</Submit>
                  </form>
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
      {isManager && (
        <section className="card stack">
          <h2>Inviter une personne</h2>
          <form action={invite} className="row">
            <input type="email" name="email" required placeholder="adresse@exemple.fr" />
            <select name="role" aria-label="Rôle" defaultValue="worker"><option value="worker">Intervenant</option><option value="manager">Manager</option></select>
            <Submit>Créer l’invitation</Submit>
          </form>
          <p className="muted">Envoyez le lien à la personne (e-mail, SMS, messagerie). Il est valable 7 jours et ne fonctionne qu’avec l’adresse invitée.</p>
          <ul className="list">
            {invitations?.map((i) => {
              const link = `${SITE_URL}/invitation/${i.token}`;
              return (
                <li key={i.id}>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <strong>{i.email}</strong> <span className="muted">· expire le {fmtDate(i.expires_at)}</span><br />
                    <input readOnly value={link} aria-label="Lien d’invitation" style={{ width: '100%' }} />
                  </span>
                  <a href={`mailto:${i.email}?subject=${encodeURIComponent('Invitation au suivi de chantiers')}&body=${encodeURIComponent(link)}`}>E-mail</a>
                  <Delete table="invitations" id={i.id} back="/equipe" label="Annuler" />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
