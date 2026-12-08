import { Delete } from '@/components/Delete';
import { Notice } from '@/components/Notice';
import { ProjectFields } from '@/components/ProjectFields';
import { Submit } from '@/components/Submit';
import { TaskFields } from '@/components/TaskFields';
import { TaskRows } from '@/components/TaskRows';
import { getMembers, getProject } from '@/lib/data';
import { PROJECT_STATUS } from '@/lib/labels';
import { createTask, updateProject } from '../../actions';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { supabase, project, profile, isManager } = await getProject(id);
  const [members, { data: stages }, { data: tasks }] = await Promise.all([
    getMembers(supabase, profile.company_id),
    supabase.from('stages').select('id, name').eq('project_id', id).order('position'),
    supabase.from('tasks').select('*').eq('project_id', id).order('due_date', { nullsFirst: false }),
  ]);
  const names = new Map(members.map((m) => [m.id as string, m.name]));
  return (
    <>
      <Notice q={await searchParams} />
      {isManager && (
        <details className="card">
          <summary>+ Nouvelle tâche</summary>
          <form action={createTask} className="stack">
            <input type="hidden" name="project_id" value={id} />
            <TaskFields members={members} stages={stages ?? []} />
            <Submit>Créer la tâche et sa checklist</Submit>
          </form>
        </details>
      )}
      <section className="card"><TaskRows tasks={tasks ?? []} names={names} /></section>
      {isManager && (
        <details className="card">
          <summary>Modifier le chantier</summary>
          <form action={updateProject} className="stack">
            <input type="hidden" name="id" value={id} />
            <ProjectFields p={project} />
            <label>Statut
              <select name="status" defaultValue={project.status}>
                {Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <Submit>Enregistrer</Submit>
          </form>
          <Delete table="projects" id={id} back="/" label="Supprimer ce chantier"
            confirm="Supprimer le chantier avec ses tâches, photos, devis et PV ?" />
        </details>
      )}
    </>
  );
}
