import {allRows} from '@/lib/paged';
import {managerMembership} from '@/lib/workspace';
import {Tr} from '@/components/Language';
import { wantsSimpleMode } from '@/lib/view-mode';
import SimpleHeader from '../mode-simple/simple-header';
import simpleStyles from '../mode-simple/simple.module.css';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import ManagerNav from '@/components/ManagerNav';
import { Submit } from '@/components/Submit';
import { createClient } from '@/lib/supabase/server';
import { displayTaskDuration, displayTaskTime, taskPlan } from '@/lib/independent-task-plan';
import TodoCheck from './todo-check';
import IndependentTaskForm, { type EditableTask, type Teammate } from './task-form';

const pagePath = '/a-faire';
const messages = {
  missing: 'Cette tâche n’est plus disponible. Actualisez votre liste.',
  save: 'La modification n’a pas été enregistrée. Réessayez.',
};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

async function signedIn() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/connexion');
  return { db, user };
}

async function saveTask(_previous: string | null, data: FormData) {
  'use server';
  const { db } = await signedIn();
  const read = (key: string) => String(data.get(key) ?? '').trim();
  const title = read('title'), id = read('id'), destination = read('destination');
  if (!title || Array.from(title).length > 200) return 'Saisissez un intitulé de 200 caractères maximum.';
  if (id && !uuid.test(id)) return messages.missing;
  const [workspace, kind, assignee, ...rest] = destination.split(':');
  if (destination && (!uuid.test(workspace) || !uuid.test(assignee ?? '') || (kind !== 'account' && kind !== 'artisan') || rest.length)) {
    return 'Choisissez une personne de votre équipe.';
  }
  const plan = taskPlan(read('start'), read('mode') || 'duration', read('duration'), read('end'));
  if (!plan) return 'Renseignez un début et une durée, ou un début et une fin postérieure (30 jours maximum).';

  const result = await db.rpc('save_independent_team_task', {
    p_id: id || null, p_title: title, p_workspace: workspace || null,
    p_target: assignee || null, p_kind: kind || null, p_start: plan.start, p_end: plan.end,
  });
  if (result.error?.code === '22023') return 'Ce collaborateur n’est plus disponible dans votre espace.';
  if (result.error) return messages.save;
  if (!result.data) return messages.missing;
  redirect(pagePath + '?enregistre=' + encodeURIComponent(crypto.randomUUID()));
}

async function changeTodo(data: FormData) {
  'use server';
  const { db, user } = await signedIn();
  const action = data.get('action'), id = data.get('id'), done = data.get('done');
  if (typeof id !== 'string' || !uuid.test(id)) redirect(pagePath + '?erreur=missing');
  if (action !== 'delete' && (action !== 'toggle' || (done !== 'yes' && done !== 'no'))) {
    redirect(pagePath + '?erreur=save');
  }
  const operation = action === 'delete'
    ? db.from('personal_todos').delete().eq('user_id', user.id)
    : db.from('personal_todos').update({ is_done: done === 'yes' });
  const result = await operation.eq('id', id).select('id').maybeSingle();
  if (result.error) redirect(pagePath + '?erreur=save');
  if (!result.data) redirect(pagePath + '?erreur=missing');
  redirect(pagePath);
}

type Todo = EditableTask & { is_done: boolean; user_id: string };

function TodoRows({ rows, heading, id, userId, teammates, simple }: {
  rows: Todo[]; heading: string; id: string; userId: string; teammates: Teammate[]; simple?: boolean;
}) {
  if (!rows.length) return null;
  return (
    <section aria-labelledby={id} className="rm-todo-section">
      <h2 id={id}>{heading} <span className="rm-count">{rows.length}</span></h2>
      <ul className="rm-todo-list">
        {rows.map(todo => {
          const owner = todo.user_id === userId;
          const assigned = Boolean(todo.assignee_id || todo.assignee_artisan_id);
          const member = teammates.find(person => person.workspace_id === todo.workspace_id
            && (owner && todo.assignee_artisan_id
              ? person.kind === 'artisan' && person.target_id === todo.assignee_artisan_id
              : person.kind === 'account' && person.user_id === (owner ? todo.assignee_id : todo.user_id)));
          const plan = taskPlan(todo.starts_at?.slice(0, 16) ?? '', 'end', '', todo.ends_at?.slice(0, 16) ?? '');
          return (
            <li key={todo.id} className="rm-todo-row">
              <form action={changeTodo}>
                <input type="hidden" name="action" value="toggle" />
                <input type="hidden" name="id" value={todo.id} />
                <input type="hidden" name="done" value={todo.is_done ? 'no' : 'yes'} />
                <TodoCheck done={todo.is_done} title={todo.title} />
              </form>
              <div className="rm-todo-description">
                <span className={todo.is_done ? 'rm-todo-done' : undefined}>{todo.title}</span>
                {assigned && <small className="rm-todo-meta">{owner
                  ? `Assignée à ${member?.display_name ?? 'un membre indisponible'}${todo.assignee_artisan_id && member && !member.has_access ? ' · compte non rattaché' : ''}`
                  : `Assignée à vous${member ? ' par ' + member.display_name : ''}`}</small>}
                {plan?.start && plan.end && plan.minutes && <small className="rm-todo-meta">
                  {displayTaskTime(plan.start)} → {displayTaskTime(plan.end)} · {displayTaskDuration(plan.minutes)}
                </small>}
              </div>
              {owner && !simple && <form action={changeTodo}>
                <input type="hidden" name="action" value="delete" />
                <input type="hidden" name="id" value={todo.id} />
                <Submit className="secondary" confirm={'Supprimer « ' + todo.title + ' » ?'}><Tr text={"Supprimer"}/></Submit>
              </form>}
              {owner && !simple && <details className="rm-todo-edit">
                <summary><Tr text={"Modifier"}/></summary>
                <IndependentTaskForm task={{ id: todo.id, title: todo.title, workspace_id: todo.workspace_id,
                  assignee_id: todo.assignee_id, assignee_artisan_id: todo.assignee_artisan_id, starts_at: todo.starts_at, ends_at: todo.ends_at }}
                  teammates={teammates} save={saveTask} />
              </details>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function PersonalTodos({ searchParams }: {
  searchParams: Promise<{ erreur?: string; nouvelle?: string; enregistre?: string }>
}) {
  const { db, user } = await signedIn();
  const { erreur, nouvelle, enregistre } = await searchParams;
  const [{ data, error }, { data: membership }, directory] = await Promise.all([
    allRows(db.from('personal_todos').select('id,title,is_done,user_id,workspace_id,assignee_id,assignee_artisan_id,starts_at,ends_at')
      .order('is_done', { ascending: true })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })),
    managerMembership(db,user.id),
    db.rpc('independent_task_team'),
  ]);
  const isManager = !!membership;
  const simple = await wantsSimpleMode(user.id);
  const rows = ((data ?? []) as Todo[]).filter(row=>!membership||!row.workspace_id||row.workspace_id===membership.workspace_id);
  const teammates = ((directory.data ?? []) as Teammate[]).filter(person=>!membership||person.workspace_id===membership.workspace_id);
  const errorMessage = erreur && Object.hasOwn(messages, erreur) ? messages[erreur as keyof typeof messages] : null;
  const unavailable = ['PGRST205', '42P01', '42703'].includes(error?.code ?? '');

  return (
    <div className={simple ? simpleStyles.shell : isManager ? 'rm-workspace' : 'rm-todo-standalone'}>
      {isManager && !simple && <ManagerNav active="personal-todos" />}
      {simple && <SimpleHeader manager={isManager} title="Tâches indépendantes" caption="Un achat, un dépannage, une chose à faire. Aucun chantier requis." section="independent" />}
      <div className="rm-content">
        {!simple && <header className="rm-heading">
          <div>
            <p className="rm-eyebrow"><Tr text={"ORGANISATION"}/></p>
            <h1><Tr text={"À faire"}/></h1>
            <p>Vos tâches, sans chantier. Notez-les, assignez-les ou planifiez-les selon vos besoins.</p>
          </div>
          {!isManager && <Link href="/interventions">← Mes interventions</Link>}
        </header>}
        <section className="rm-panel rm-todo-panel" aria-label="Mes tâches">
          {error ? (
            <p role="alert">{unavailable ? 'La liste n’est pas encore activée dans cet environnement.' : 'Impossible de charger votre liste. Réessayez dans un instant.'}</p>
          ) : (
            <>
              {errorMessage && <p role="alert" className="notice error">{errorMessage}</p>}
              {directory.error && <p role="status" className="muted">La liste de l’équipe est temporairement indisponible.</p>}
              {enregistre && <p role="status" className="muted">Tâche enregistrée.</p>}
              <IndependentTaskForm key={enregistre || 'new'} teammates={teammates} save={saveTask} simple={simple} autoFocus={nouvelle === '1'} />
              {!rows.length && <p className="muted">Votre liste est vide. Un titre suffit pour ajouter une tâche.</p>}
              <TodoRows key={'open-' + (enregistre || '')} rows={rows.filter(todo => !todo.is_done)} heading="À cocher"
                id="todo-open" userId={user.id} teammates={teammates} simple={simple} />
              <TodoRows key={'done-' + (enregistre || '')} rows={rows.filter(todo => todo.is_done)} heading="Terminées"
                id="todo-done" userId={user.id} teammates={teammates} simple={simple} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
