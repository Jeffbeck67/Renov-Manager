import Link from 'next/link';
import { Delete } from '@/components/Delete';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { getProject } from '@/lib/data';
import { DECISION, fmtDate } from '@/lib/labels';
import { addReserve, createReception, liftReserve } from '../../../actions';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { supabase, isManager } = await getProject(id);
  const { data: receptions } = await supabase.from('receptions').select('*, reserves(*)').eq('project_id', id)
    .order('created_at', { ascending: false }).order('created_at', { referencedTable: 'reserves' });
  const path = `/chantiers/${id}/reception`;
  return (
    <>
      <Notice q={await searchParams} />
      {isManager && (
        <details className="card">
          <summary>+ Nouveau procès-verbal</summary>
          <form action={createReception} className="stack">
            <input type="hidden" name="project_id" value={id} />
            <label>Date de réception<input type="date" name="reception_date" required defaultValue={new Date().toISOString().slice(0, 10)} /></label>
            <label>Décision<select name="decision">{Object.entries(DECISION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Personnes présentes<textarea name="participants" /></label>
            <label>Observations<textarea name="observations" /></label>
            <Submit>Créer le PV</Submit>
          </form>
        </details>
      )}
      {!receptions?.length && <p className="muted">Aucun procès-verbal.</p>}
      {receptions?.map((r) => (
        <section key={r.id} className="card stack">
          <div className="between">
            <h2>{DECISION[r.decision as keyof typeof DECISION]} · {fmtDate(r.reception_date)}</h2>
            <Link className="button" href={`/imprimer/pv/${r.id}`}>Générer le PV</Link>
          </div>
          <ul className="list">
            {r.reserves.map((s: { id: string; description: string; due_date: string | null; lifted_at: string | null }) => (
              <li key={s.id}>
                <span>{s.description}<br /><span className="muted">{s.lifted_at ? `Levée le ${fmtDate(s.lifted_at)}` : `À lever avant le ${fmtDate(s.due_date)}`}</span></span>
                {isManager && (
                  <span className="row">
                    {!s.lifted_at && (
                      <form action={liftReserve}>
                        <input type="hidden" name="project_id" value={id} />
                        <input type="hidden" name="id" value={s.id} />
                        <Submit className="secondary">Lever</Submit>
                      </form>
                    )}
                    <Delete table="reserves" id={s.id} back={path} />
                  </span>
                )}
              </li>
            ))}
          </ul>
          {isManager && r.decision === 'avec_reserves' && (
            <form action={addReserve} className="row">
              <input type="hidden" name="project_id" value={id} />
              <input type="hidden" name="reception_id" value={r.id} />
              <input name="description" required placeholder="Nouvelle réserve" />
              <input type="date" name="due_date" aria-label="Date limite de levée" />
              <Submit className="secondary">Ajouter</Submit>
            </form>
          )}
          {isManager && <Delete table="receptions" id={r.id} back={path} label="Supprimer le PV" />}
        </section>
      ))}
    </>
  );
}
