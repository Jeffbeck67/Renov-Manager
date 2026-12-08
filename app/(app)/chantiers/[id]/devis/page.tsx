import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Delete } from '@/components/Delete';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { getProject } from '@/lib/data';
import { fmtMoney, QUOTE_STATUS, UNITS } from '@/lib/labels';
import { quoteTotals } from '@/lib/quote';
import { createQuote, saveLine, updateQuote } from '../../../actions';

type Line = { id: string; designation: string; unit: string; quantity: number; unit_price: number; vat_rate: number };

function LineForm({ projectId, quoteId, line }: { projectId: string; quoteId: string; line?: Line }) {
  return (
    <form action={saveLine} className="grid">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="quote_id" value={quoteId} />
      <input type="hidden" name="id" value={line?.id ?? ''} />
      <label>Désignation<input name="designation" required defaultValue={line?.designation} /></label>
      <label>Quantité<input name="quantity" inputMode="decimal" required defaultValue={line?.quantity ?? 1} /></label>
      <label>Unité<select name="unit" defaultValue={line?.unit ?? 'u'}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
      <label>Prix unitaire HT<input name="unit_price" inputMode="decimal" required defaultValue={line?.unit_price} /></label>
      <label>TVA %<input name="vat_rate" inputMode="decimal" required defaultValue={line?.vat_rate ?? 20} /></label>
      <Submit className="secondary">{line ? 'Mettre à jour' : 'Ajouter la ligne'}</Submit>
    </form>
  );
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { supabase, isManager } = await getProject(id);
  if (!isManager) redirect(`/chantiers/${id}`);
  const { data: quotes } = await supabase.from('quotes').select('*, quote_lines(*)').eq('project_id', id)
    .order('created_at', { ascending: false }).order('created_at', { referencedTable: 'quote_lines' });
  const path = `/chantiers/${id}/devis`;
  return (
    <>
      <Notice q={await searchParams} />
      <form action={createQuote} className="card between">
        <input type="hidden" name="project_id" value={id} />
        <label className="check"><input type="checkbox" name="from_quantities" defaultChecked /> Reprendre les lignes du métré</label>
        <Submit>Nouveau devis</Submit>
      </form>
      {quotes?.map((q) => {
        const lines = q.quote_lines as Line[];
        const totals = quoteTotals(lines);
        return (
          <section key={q.id} className="card stack">
            <div className="between">
              <h2>{q.number} <span className="tag">{QUOTE_STATUS[q.status as keyof typeof QUOTE_STATUS]}</span></h2>
              <Link className="button" href={`/imprimer/devis/${q.id}`}>Aperçu / PDF</Link>
            </div>
            <p><strong>{fmtMoney(totals.ht)} HT · {fmtMoney(totals.ttc)} TTC</strong> <span className="muted">({lines.length} ligne(s))</span></p>
            <details>
              <summary>Lignes et prix</summary>
              <div className="stack">
                {lines.map((l) => (
                  <div key={l.id}>
                    <LineForm projectId={id} quoteId={q.id} line={l} />
                    <Delete table="quote_lines" id={l.id} back={path} label="Retirer la ligne" />
                  </div>
                ))}
                <h2>Nouvelle ligne</h2>
                <LineForm projectId={id} quoteId={q.id} />
              </div>
            </details>
            <details>
              <summary>Statut, validité, conditions</summary>
              <form action={updateQuote} className="stack">
                <input type="hidden" name="project_id" value={id} />
                <input type="hidden" name="id" value={q.id} />
                <label>Statut<select name="status" defaultValue={q.status}>{Object.entries(QUOTE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label>Valable jusqu’au<input type="date" name="valid_until" defaultValue={q.valid_until ?? ''} /></label>
                <label>Conditions et remarques<textarea name="notes" defaultValue={q.notes ?? ''} /></label>
                <Submit>Enregistrer</Submit>
              </form>
              <Delete table="quotes" id={q.id} back={path} label="Supprimer le devis" />
            </details>
          </section>
        );
      })}
    </>
  );
}
