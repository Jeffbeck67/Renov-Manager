import Link from 'next/link';
import { fmtDate, PRIORITY, STATUS } from '@/lib/labels';
import { tradeLabel } from '@/lib/materials';

export type TaskRow = {
  id: string; title: string; status: keyof typeof STATUS; priority: keyof typeof PRIORITY;
  due_date: string | null; trade: string; assignee_id: string | null;
};

export function TaskRows({ tasks, names }: { tasks: TaskRow[]; names?: Map<string, string> }) {
  const today = new Date().toISOString().slice(0, 10);
  if (!tasks.length) return <p className="muted">Aucune tâche.</p>;
  return (
    <ul className="list">
      {tasks.map((t) => (
        <li key={t.id}>
          <Link href={`/taches/${t.id}`}>
            <strong>{t.title}</strong>
            <span className="muted">
              {tradeLabel(t.trade)}{names && ` · ${names.get(t.assignee_id ?? '') ?? 'Non affectée'}`}
              {t.due_date && <> · <span className={t.status !== 'terminee' && t.due_date < today ? 'late' : ''}>échéance {fmtDate(t.due_date)}</span></>}
            </span>
          </Link>
          <span className="tags">
            {(t.priority === 'haute' || t.priority === 'urgente') && <span className={`tag ${t.priority}`}>{PRIORITY[t.priority]}</span>}
            <span className={`tag ${t.status}`}>{STATUS[t.status]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
