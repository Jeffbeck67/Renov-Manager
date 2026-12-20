export class TaskValidationError extends Error {}
export const taskLabels = {todo:'À faire', doing:'En cours', done:'Terminée'} as const;
export type TaskStatus = keyof typeof taskLabels;
export const taskStatuses = Object.keys(taskLabels) as TaskStatus[];
export const reopenWarning = 'Réouvrir cette tâche annule sa validation par le Manager. Continuer ?';
export const taskConflict = 'Cette tâche a été modifiée. Rechargez la page avant de réessayer.';
const isStatus = (value:string): value is TaskStatus => Object.hasOwn(taskLabels, value);
export function requiresReopenConfirmation(validated: boolean, status: TaskStatus) {
  return validated && status !== 'done';
}
export function managerTaskTransition(current:{status:string; version:number; validated_at:string|null}, status:string, version:number, confirmed:boolean) {
  if (!Number.isSafeInteger(version) || current.version !== version) throw new TaskValidationError(taskConflict);
  if (!isStatus(status)) throw new TaskValidationError('Statut de tâche invalide.');
  const reopen = requiresReopenConfirmation(Boolean(current.validated_at),status);
  if (reopen && !confirmed) throw new TaskValidationError('Confirmez la réouverture de la tâche validée.');
  return {status, ...(reopen ? {validated_at:null,validated_by:null} : {})};
}
function date(value: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) throw new TaskValidationError('Date de tâche invalide.');
  const parsed = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== value) throw new TaskValidationError('Date de tâche invalide.');
  return value;
}
type GetField = (field:string) => string;
export function taskDates(get:GetField) {
  const start_date = date(get('start_date')), end_date = date(get('end_date'));
  if (start_date && end_date && end_date < start_date) throw new TaskValidationError('La date de fin doit être postérieure ou égale à la date de début.');
  return {start_date,end_date};
}
function number(value:string, minimum:number, maximum:number, label:string, integer = false) {
  const n = Number(value);
  if (!/^\d+(?:\.\d+)?$/.test(value) && !/^\.\d+$/.test(value) || !Number.isFinite(n) || n < minimum || n > maximum || integer && !Number.isInteger(n)) {
    throw new TaskValidationError(label + ' invalide.');
  }
  return n;
}
export function taskFields(get:GetField) {
  const title = get('name');
  if (!title || title.length > 250) throw new TaskValidationError('Le titre de la tâche doit contenir 1 à 250 caractères.');
  const priority = get('priority') || 'normal';
  if (!['low','normal','high','urgent'].includes(priority)) throw new TaskValidationError('Priorité de tâche invalide.');
  const hours = get('labour_hours');
  return {
    ...taskDates(get), title, priority,
    description:get('description') || null, artisan_id:get('artisan_id') || null,
    estimated_minutes: hours ? Math.round(number(hours, 1 / 60000, 100000, 'Durée') * 60000) / 1000 : null,
    crew_size:number(get('crew_size') || '1', 1, 100, 'Nombre d’artisans', true),
    wait_hours:number(get('wait_hours') || '0', 0, 100000, 'Temps d’attente'),
  };
}
export function typedTaskFields(get:GetField) {
  return {
    p_template_version:number(get('template_version'),1,Number.MAX_SAFE_INTEGER,'Version de tâche type',true),
    p_quantity:number(get('work_quantity'),.001,1000000,'Quantité de travaux'),
  };
}
export function readProjectPlan(value:string) {
  if (!value) return [];
  let plan:unknown;
  try {
    if (value.length > 450000) throw Error();
    plan = JSON.parse(value);
    if (!Array.isArray(plan) || plan.length > 100) throw Error();
    return plan.map((item:unknown) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw Error();
      const {title,description,template_id,version,quantity,generate} = item as Record<string,unknown>;
      if (typeof title !== 'string' || !title.trim() || title.trim().length > 250 ||
        typeof description !== 'string' || description.length > 4000 ||
        template_id !== null || version !== null || quantity !== null || generate !== false) throw Error();
      return {title:title.trim(),description:description.trim(),template_id:null,version:null,quantity:null,generate:false};
    });
  } catch {
    throw new TaskValidationError('Liste de tâches invalide. Vérifiez les intitulés et les descriptions.');
  }
}
export function operationalTasks<T extends {project_id:string}>(tasks:readonly T[], projects:readonly {id:string;status:string}[]) {
  const active = new Set(projects.filter(p => p.status !== 'archived' && p.status !== 'closed').map(p => p.id));
  return tasks.filter(t => active.has(t.project_id));
}
