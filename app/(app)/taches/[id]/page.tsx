import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Delete } from '@/components/Delete';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { TaskFields } from '@/components/TaskFields';
import { Upload } from '@/components/Upload';
import { requireCompany } from '@/lib/auth';
import { getMembers, signedUrls } from '@/lib/data';
import { fmtDate, fmtNumber, PRIORITY, STATUS } from '@/lib/labels';
import { tradeLabel } from '@/lib/materials';
import { addLink, addMaterial, setTaskStatus, toggleMaterial, updateTask } from '../../actions';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { supabase, user, profile, isManager } = await requireCompany();
  const { data: task } = await supabase.from('tasks').select('*, projects(name)').eq('id', id).maybeSingle();
  if (!task) notFound();
  const [members, { data: stages }, { data: materials }, { data: files }] = await Promise.all([
    getMembers(supabase, profile.company_id),
    supabase.from('stages').select('id, name').eq('project_id', task.project_id).order('position'),
    supabase.from('task_materials').select('*').eq('task_id', id).order('created_at').order('label'),
    supabase.from('attachments').select('*').eq('task_id', id).order('created_at'),
  ]);
  const urls = await signedUrls(supabase, (files ?? []).map((a) => a.storage_path).filter(Boolean));
  const mine = task.assignee_id === user.id;
  const canCheck = isManager || mine;
  const path = `/taches/${id}`;
  const assignee = members.find((m) => m.id === task.assignee_id)?.name ?? 'Non affectée';

  return (
    <>
      <p><Link href={`/chantiers/${task.project_id}`}>← {task.projects.name}</Link></p>
      <h1>{task.title}</h1>
      <Notice q={await searchParams} />
      <section className="card stack">
        <p className="muted">
          {tradeLabel(task.trade)} · priorité {(PRIORITY[task.priority as keyof typeof PRIORITY] ?? 'Normale').toLowerCase()} · {assignee}<br />
          Début {fmtDate(task.start_date)} · échéance {fmtDate(task.due_date)} · {task.estimated_hours === null ? '—' : fmtNumber(task.estimated_hours)} h estimées
        </p>
        {task.description && <p>{task.description}</p>}
        <div className="row">
          {Object.entries(STATUS).map(([k, v]) => (
            <form key={k} action={setTaskStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value={k} />
              {canCheck
                ? <button className={task.status === k ? '' : 'secondary'} aria-pressed={task.status === k}>{v}</button>
                : task.status === k && <span className={`tag ${k}`}>{v}</span>}
            </form>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Checklist matériel ({materials?.filter((m) => m.checked).length ?? 0}/{materials?.length ?? 0})</h2>
        <ul className="list">
          {materials?.map((m) => (
            <li key={m.id}>
              <form action={toggleMaterial} className="item">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="task_id" value={id} />
                <input type="hidden" name="checked" value={String(!m.checked)} />
                <button className="secondary" disabled={!canCheck} aria-pressed={m.checked} aria-label={`${m.checked ? 'Décocher' : 'Cocher'} ${m.label}`}>{m.checked ? '☑' : '☐'}</button>
                <span>{m.label}</span>
              </form>
              {isManager && <Delete table="task_materials" id={m.id} back={path} label="Retirer" />}
            </li>
          ))}
        </ul>
        {isManager && (
          <form action={addMaterial} className="row">
            <input type="hidden" name="task_id" value={id} />
            <input name="label" required placeholder="Ajouter un matériel" />
            <Submit className="secondary">Ajouter</Submit>
          </form>
        )}
      </section>

      <section className="card stack">
        <h2>Documents et liens</h2>
        <ul className="list">
          {files?.map((a) => (
            <li key={a.id}>
              <a href={a.kind === 'link' ? a.url : urls.get(a.storage_path)} target="_blank" rel="noreferrer noopener">
                {a.kind === 'link' ? '🔗' : '📄'} {a.name}
              </a>
              {(isManager || a.created_by === user.id) && <Delete table="attachments" id={a.id} back={path} />}
            </li>
          ))}
        </ul>
        <Upload companyId={profile.company_id} projectId={task.project_id} target={{ kind: 'document', taskId: id }} />
        <form action={addLink} className="row">
          <input type="hidden" name="task_id" value={id} />
          <input type="url" name="url" required placeholder="https://…" />
          <input name="name" placeholder="Nom du lien" />
          <Submit className="secondary">Ajouter le lien</Submit>
        </form>
      </section>

      {isManager && (
        <details className="card">
          <summary>Modifier la tâche</summary>
          <form action={updateTask} className="stack">
            <input type="hidden" name="id" value={id} />
            <TaskFields t={task} members={members} stages={stages ?? []} />
            <Submit>Enregistrer</Submit>
          </form>
          <Delete table="tasks" id={id} back={`/chantiers/${task.project_id}`} label="Supprimer la tâche" />
        </details>
      )}
    </>
  );
}
