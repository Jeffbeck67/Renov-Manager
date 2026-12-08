import { PRIORITY } from '@/lib/labels';
import { TRADES } from '@/lib/materials';

type T = {
  title?: string; description?: string | null; priority?: string; start_date?: string | null; due_date?: string | null;
  estimated_hours?: number | null; trade?: string; assignee_id?: string | null; stage_id?: string | null;
};
type Option = { id: string; name: string };

export function TaskFields({ t = {}, members, stages }: { t?: T; members: Option[]; stages: Option[] }) {
  return (
    <>
      <label>Titre<input name="title" required maxLength={200} defaultValue={t.title} /></label>
      <div className="grid">
        <label>Métier
          <select name="trade" defaultValue={t.trade ?? 'autre'}>
            {Object.entries(TRADES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label>Priorité
          <select name="priority" defaultValue={t.priority ?? 'normale'}>
            {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Intervenant
          <select name="assignee_id" defaultValue={t.assignee_id ?? ''}>
            <option value="">Non affectée</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label>Étape
          <select name="stage_id" defaultValue={t.stage_id ?? ''}>
            <option value="">Sans étape</option>
            {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Début<input type="date" name="start_date" defaultValue={t.start_date ?? ''} /></label>
        <label>Échéance<input type="date" name="due_date" defaultValue={t.due_date ?? ''} /></label>
        <label>Durée estimée (heures)<input name="estimated_hours" inputMode="decimal" defaultValue={t.estimated_hours ?? ''} /></label>
      </div>
      <label>Description<textarea name="description" defaultValue={t.description ?? ''} /></label>
    </>
  );
}
