import Link from 'next/link';
import { Notice } from '@/components/Notice';
import { ProjectFields } from '@/components/ProjectFields';
import { Submit } from '@/components/Submit';
import { TaskRows } from '@/components/TaskRows';
import { requireCompany } from '@/lib/auth';
import { PROJECT_STATUS } from '@/lib/labels';
import { createProject } from './actions';

export default async function Home({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { supabase, user, isManager } = await requireCompany();
  const [{ data: projects }, { data: mine }] = await Promise.all([
    supabase.from('projects').select('*, tasks(status)').order('created_at', { ascending: false }),
    supabase.from('tasks').select('*').eq('assignee_id', user.id).neq('status', 'terminee').order('due_date', { nullsFirst: false }),
  ]);
  return (
    <>
      <Notice q={await searchParams} />
      {!!mine?.length && <section className="card"><h2>Mes tâches à faire</h2><TaskRows tasks={mine} /></section>}
      <h1>Chantiers</h1>
      {isManager && (
        <details className="card">
          <summary>+ Nouveau chantier</summary>
          <form action={createProject} className="stack"><ProjectFields /><Submit>Créer le chantier</Submit></form>
        </details>
      )}
      <section className="card">
        {!projects?.length ? <p className="muted">Aucun chantier pour le moment.</p> : (
          <ul className="list">
            {projects.map((p) => {
              const total = p.tasks.length;
              const finished = p.tasks.filter((t: { status: string }) => t.status === 'terminee').length;
              return (
                <li key={p.id}>
                  <Link href={`/chantiers/${p.id}`}>
                    <strong>{p.name}</strong>
                    <span className="muted">{[p.client_name, p.address].filter(Boolean).join(' · ')}</span>
                    <span className="muted">{finished}/{total} tâche(s) terminée(s)</span>
                  </Link>
                  <span className="tag">{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
