'use client';

import {Tr} from '@/components/Language';
import { useActionState, useState } from 'react';
import { Submit } from '@/components/Submit';
import { displayTaskDuration, displayTaskTime, maxTaskMinutes, taskPlan } from '@/lib/independent-task-plan';

export type Teammate = { workspace_id: string; workspace_name: string; target_id: string; kind: 'account' | 'artisan';
  user_id: string | null; display_name: string; role: string; has_access: boolean };
const quickDurations = [[30, '30 min'], [60, '1 h'], [120, '2 h'], [240, '4 h'], [480, '8 h']] as const;
const destinationKey = (member: Teammate) => [member.workspace_id, member.kind, member.target_id].join(':');
export type EditableTask = { id: string; title: string; workspace_id: string | null; assignee_id: string | null; assignee_artisan_id: string | null; starts_at: string | null; ends_at: string | null };
type SaveAction = (previous: string | null, form: FormData) => Promise<string | null>;

export default function IndependentTaskForm({ teammates, save, task, autoFocus, simple }: {
  teammates: Teammate[]; save: SaveAction; task?: EditableTask; autoFocus?: boolean; simple?: boolean;
}) {
  const [error, formAction] = useActionState(save, null);
  const titleId = task ? 'task-title-' + task.id : 'todo-title';
  const [title, setTitle] = useState(task?.title ?? '');
  const savedDestination = task?.workspace_id && (task.assignee_artisan_id || task.assignee_id)
    ? [task.workspace_id, task.assignee_artisan_id ? 'artisan' : 'account', task.assignee_artisan_id || task.assignee_id].join(':') : '';
  const [destination, setDestination] = useState(savedDestination);
  const [start, setStart] = useState(task?.starts_at?.slice(0, 16) ?? '');
  const initialEnd = task?.ends_at?.slice(0, 16) ?? '';
  const [end, setEnd] = useState(initialEnd);
  const [mode, setMode] = useState<'duration' | 'end'>('duration');
  const [duration, setDuration] = useState(String(taskPlan(start, 'end', '', initialEnd)?.minutes ?? ''));
  const plan = taskPlan(start, mode, duration, end);
  const groups = new Map<string, Teammate[]>();
  const accounts = new Set(teammates.filter(m => m.kind === 'account').map(m => `${m.workspace_id}:${m.user_id}`));
  for (const member of teammates) {
    // When both a fiche and a usable account exist, display the account once,
    // but keep an already selected fiche editable.
    if (member.kind === 'artisan' && member.user_id && accounts.has(`${member.workspace_id}:${member.user_id}`)
      && destinationKey(member) !== savedDestination) continue;
    const group = groups.get(member.workspace_id);
    if (group) group.push(member);
    else groups.set(member.workspace_id, [member]);
  }
  const person = teammates.find(member => destination === destinationKey(member));

  const assignment = <label><span id={titleId + "-assign-label"}><Tr text={"Assigner à"}/></span>
    <select aria-labelledby={titleId + "-assign-label"} name="destination" value={destination} onChange={event => setDestination(event.target.value)}>
      <option value=""><Tr text={"Moi uniquement"}/></option>
      {destination && !person && <option value={destination} disabled><Tr text={"Personne indisponible"}/></option>}
      {Array.from(groups, ([id, members]) => <optgroup key={id} label={members[0].workspace_name}>
        {members.map(member => <option key={destinationKey(member)} value={destinationKey(member)}>
          {member.display_name} ({member.role === 'manager' ? 'Manager' : member.has_access ? 'Artisan' : 'Artisan, sans accès pour le moment'})
        </option>)}
      </optgroup>)}
    </select>
  </label>;

  return (
    <form action={formAction} className="rm-todo-add">
      {task && <input type="hidden" name="id" value={task.id} />}
      <label htmlFor={titleId}>{task ? 'Intitulé' : 'Nouvelle tâche'}
        <input id={titleId} name="title" placeholder="Ex. Acheter des cartouches de silicone" maxLength={200}
          value={title} onChange={event => setTitle(event.target.value)} autoFocus={autoFocus} required />
      </label>
      {simple && assignment}
      <Submit className="rm-primary">{task ? 'Enregistrer' : 'Ajouter'}</Submit>
      <details className="rm-todo-options" open={task ? true : undefined}>
        <summary>{simple ? 'Plus d’options' : 'Assigner et planifier'} <small><Tr text={"(facultatif)"}/></small></summary>
        <div className="rm-todo-fields">
          {!simple && assignment}
          {!teammates.length && <small className="muted"><Tr text={"Aucun autre collaborateur actif dans votre espace."}/></small>}
          <small className="muted" aria-live="polite">
            {person ? (person.has_access ? `Visible par vous et ${person.display_name}.`
              : 'Visible uniquement par vous jusqu’au rattachement d’un compte actif à cette fiche.') : destination
              ? 'Choisissez une autre personne ou rendez la tâche privée.'
              : 'Visible uniquement par vous.'}
          </small>
          <div className="rm-todo-dates">
            <label>Début (heure de Paris)
              <input name="start" type="datetime-local" value={start} onChange={event => setStart(event.target.value)} />
            </label>
            <label><span id={titleId + "-mode-label"}><Tr text={"Calcul du créneau"}/></span>
              <select aria-labelledby={titleId + "-mode-label"} name="mode" value={mode} onChange={event => {
                if (event.target.value === 'end') {
                  if (plan?.end) setEnd(plan.end);
                  setMode('end');
                } else {
                  if (plan?.minutes) setDuration(String(plan.minutes));
                  setMode('duration');
                }
              }}>
                <option value="duration"><Tr text={"Saisir la durée"}/></option>
                <option value="end"><Tr text={"Saisir la fin"}/></option>
              </select>
            </label>
            {mode === 'duration'
              ? <div className="stack"><label>Durée (en minutes)
                  <input name="duration" type="number" inputMode="numeric" min="1" max={maxTaskMinutes} step="1"
                    placeholder="Ex. 90" value={duration} onChange={event => setDuration(event.target.value)} />
                </label>
                <div role="group" aria-label="Durées rapides" style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                  {quickDurations.map(([minutes,label])=><button key={minutes} type="button" className="secondary"
                    aria-pressed={duration === String(minutes)} onClick={()=>setDuration(String(minutes))}>{label}</button>)}
                </div></div>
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
          }}><Tr text={"Retirer le créneau"}/></button>}
        </div>
      </details>
      {error && <p role="alert" className="notice error rm-todo-form-error">{error}</p>}
    </form>
  );
}
