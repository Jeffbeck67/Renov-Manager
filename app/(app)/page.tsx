import Link from 'next/link';
import { Notice } from '@/components/Notice';
import { ProjectFields } from '@/components/ProjectFields';
import { Submit } from '@/components/Submit';
import { TaskRows } from '@/components/TaskRows';
import { requireCompany } from '@/lib/auth';
import { PROJECT_STATUS, STATUS } from '@/lib/labels';
import { createProject } from './actions';

type Task = { id: string; status: string; priority?: string; due_date?: string | null; title?: string };
type Project = { id: string; name: string; client_name?: string | null; address?: string | null; status: string; tasks: Task[] };

export default async function Home({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { supabase, user, isManager } = await requireCompany();
  const [{ data: projects }, { data: mine }] = await Promise.all([
    supabase.from('projects').select('*, tasks(id,status,priority,due_date,title)').order('created_at', { ascending: false }),
    supabase.from('tasks').select('*').eq('assignee_id', user.id).neq('status', 'terminee').order('due_date', { nullsFirst: false }),
  ]);
  const chantierList = (projects ?? []) as Project[];
  const allTasks = chantierList.flatMap((p) => p.tasks ?? []);
  const done = allTasks.filter((t) => t.status === 'terminee').length;
  const active = chantierList.filter((p) => p.status === 'en_cours').length;
  const late = allTasks.filter((t) => t.status !== 'terminee' && t.due_date && t.due_date < new Date().toISOString().slice(0, 10)).length;
  const progress = allTasks.length ? Math.round((done / allTasks.length) * 100) : 0;

  return (
    <div className="dashboard">
      <Notice q={await searchParams} />
      <div className="dashboard-heading">
        <div><p className="eyebrow">VOTRE ACTIVITÉ</p><h1>Tableau de bord</h1><p className="muted">Une vue d’ensemble de vos chantiers et de leur avancement.</p></div>
        {isManager && <details className="new-project"><summary>+ Nouveau chantier</summary><form action={createProject} className="stack"><ProjectFields /><Submit>Créer le chantier</Submit></form></details>}
      </div>

      <section className="dashboard-stats" aria-label="Indicateurs">
        <article className="stat-card"><span className="stat-label">Chantiers en cours</span><strong>{active}</strong><span className="stat-foot">sur {chantierList.length} chantier(s)</span></article>
        <article className="stat-card"><span className="stat-label">Tâches terminées</span><strong>{done}<small>/{allTasks.length}</small></strong><div className="mini-progress"><span style={{ width: `${progress}%` }} /></div><span className="stat-foot">{progress}% d’avancement global</span></article>
        <article className="stat-card"><span className="stat-label">À traiter</span><strong>{allTasks.length - done}</strong><span className="stat-foot">tâches non terminées</span></article>
        <article className={late ? 'stat-card stat-alert' : 'stat-card'}><span className="stat-label">En retard</span><strong>{late}</strong><span className="stat-foot">échéance dépassée</span></article>
      </section>

      {!!mine?.length && <section className="card dashboard-my-tasks"><div className="section-heading"><div><p className="eyebrow">POUR VOUS</p><h2>Mes tâches à faire</h2></div><span className="tag">{mine.length} à traiter</span></div><TaskRows tasks={mine} /></section>}

      <section className="dashboard-projects">
        <div className="section-heading"><div><p className="eyebrow">SUIVI OPÉRATIONNEL</p><h2>Vos chantiers</h2></div><span className="muted">{chantierList.length} projet(s)</span></div>
        {!chantierList.length ? <div className="card empty-state"><h2>Bienvenue !</h2><p className="muted">Créez votre premier chantier pour commencer à organiser les tâches et suivre l’avancement.</p>{isManager && <p>Utilisez « Nouveau chantier » ci-dessus.</p>}</div> : <div className="project-grid">
          {chantierList.map((p) => {
            const tasks = p.tasks ?? [];
            const completed = tasks.filter((t) => t.status === 'terminee').length;
            const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
            const overdue = tasks.filter((t) => t.status !== 'terminee' && t.due_date && t.due_date < new Date().toISOString().slice(0, 10)).length;
            return <Link className="project-card" key={p.id} href={`/chantiers/${p.id}`}>
              <div className="project-card-top"><span className={`tag project-status ${p.status}`}>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS] ?? p.status}</span><span className="project-arrow" aria-hidden="true">↗</span></div>
              <h3>{p.name}</h3><p className="project-meta">{[p.client_name, p.address].filter(Boolean).join(' · ') || 'Client / adresse non renseigné'}</p>
              <div className="project-progress-label"><span>Avancement</span><strong>{percent}%</strong></div><div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
              <div className="project-card-bottom"><span>{completed} / {tasks.length} tâches terminées</span>{overdue > 0 ? <span className="late">{overdue} en retard</span> : <span className="muted">{tasks.length - completed} restante(s)</span>}</div>
            </Link>;
          })}
        </div>}
      </section>
    </div>
  );
}
