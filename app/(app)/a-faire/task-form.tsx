'use client';

import { useActionState, useState } from 'react';
import { Submit } from '@/components/Submit';
import { displayTaskDuration, displayTaskTime, maxTaskMinutes, taskPlan } from '@/lib/independent-task-plan';

export type Teammate = { workspace_id: string; workspace_name: string; user_id: string; display_name: string; role: string };
export type EditableTask = { id: string; title: string; workspace_id: string | null; assignee_id: string | null; starts_at: string | null; ends_at: string | null };
type SaveAction = (previous: string | null, form: FormData) => Promise<string | null>;

export default function IndependentTaskForm({ teammates, save, task, autoFocus }: {
  teammates: Teammate[]; save: SaveAction; task?: EditableTask; autoFocus?: boolean;
}) {
  const [error, formAction] = useActionState(save, null);
  const titleId = task ? 'task-title-' + task.id : 'todo-title';
  const [title, setTitle] = useState(task?.title ?? '');
  const [destination, setDestination] = useState(task?.workspace_id && task.assignee_id ? `${task.workspace_id}:${task.assignee_id}` : '');
  const [start, setStart] = useState(task?.starts_at?.slice(0, 16) ?? '');
  const initialEnd = task?.ends_at?.slice(0, 16) ?? '';
  const [end, setEnd] = useState(initialEnd);
  const [mode, setMode] = useState<'duration' | 'end'>('duration');
  const [duration, setDuration] = useState(String(taskPlan(start, 'end', '', initialEnd)?.minutes ?? ''));
  const plan = taskPlan(start, mode, duration, end);
  const groups = new Map<string, Teammate[]>();
  for (const member of teammates) {
    const group = groups.get(member.workspace_id);
    if (group) group.push(member);
    else groups.set(member.workspace_id, [member]);
  }
  const person = teammates.find(member => destination === `${member.workspace_id}:${member.user_id}`);

  return (
    <form action={formAction} className="rm-todo-add">
      {task && <input type="hidden" name="id" value={task.id} />}
      <label htmlFor={titleId}>{task ? 'Intitulé' : 'Nouvelle tâche'}
        <input id={titleId} name="title" placeholder="Ex. Acheter des cartouches de silicone" maxLength={200}
          value={title} onChange={event => setTitle(event.target.value)} autoFocus={autoFocus} required />
      </label>
      <Submit className="rm-primary">{task ? 'Enregistrer' : 'Ajouter'}</Submit>
      <details className="rm-todo-options" open={task ? true : undefined}>
        <summary>Assigner et planifier <small>(facultatif)</small></summary>
        <div className="rm-todo-fields">
          <label><span id={titleId + "-assign-label"}>Assigner à</span>
            <select aria-labelledby={titleId + "-assign-label"} name="destination" value={destination} onChange={event => setDestination(event.target.value)}>
              <option value="">Moi uniquement</option>
              {destination && !person && <option value={destination} disabled>Personne indisponible</option>}
              {Array.from(groups, ([id, members]) => (
                <optgroup key={id} label={members[0].workspace_name}>
                  {members.map(member => (
                    <option key={member.user_id} value={`${id}:${member.user_id}`}>
                      {member.display_name} ({member.role === 'manager' ? 'Manager' : 'Artisan'})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {!teammates.length && <small className="muted">Aucun autre compte actif dans votre équipe.</small>}
          <small className="muted" aria-live="polite">
            {person ? `Visible par vous et ${person.display_name}.` : destination
              ? 'Choisissez une autre personne ou rendez la tâche privée.'
              : 'Visible uniquement par vous.'}
          </small>
          <div className="rm-todo-dates">
            <label>Début (heure de Paris)
              <input name="start" type="datetime-local" value={start} onChange={event => setStart(event.target.value)} />
            </label>
            <label><span id={titleId + "-mode-label"}>Calcul du créneau</span>
              <select aria-labelledby={titleId + "-mode-label"} name="mode" value={mode} onChange={event => {
                if (event.target.value === 'end') {
                  if (plan?.end) setEnd(plan.end);
                  setMode('end');
                } else {
                  if (plan?.minutes) setDuration(String(plan.minutes));
                  setMode('duration');
                }
              }}>
                <option value="duration">Saisir la durée</option>
                <option value="end">Saisir la fin</option>
              </select>
            </label>
            {mode === 'duration'
              ? <label>Durée (en minutes)
                  <input name="duration" type="number" inputMode="numeric" min="1" max={maxTaskMinutes} step="1"
                    placeholder="Ex. 90" value={duration} onChange={event => setDuration(event.target.value)} />
                </label>
              : <label>Fin (heure de Paris)
                  <input name="end" type="datetime-local" value={end} onChange={event => setEnd(event.target.value)} />
                </label>}
          </div>
          <output className="muted" aria-live="polite">
            {plan?.end && plan.minutes
              ? mode === 'duration' ? 'Fin : ' + displayTaskTime(plan.end) : 'Durée : ' + displayTaskDuration(plan.minutes)
              : 'Pour planifier : indiquez un début et une durée, ou un début et une fin.'}
          </output>
          {(start || duration || end) && <button className="secondary rm-todo-clear" type="button" onClick={() => {
            setStart(''); setEnd(''); setDuration('');
          }}>Retirer le créneau</button>}
        </div>
      </details>
      {error && <p role="alert" className="notice error rm-todo-form-error">{error}</p>}
    </form>
  );
}
