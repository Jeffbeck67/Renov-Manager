import { notFound } from 'next/navigation';
import { Print } from '@/components/Print';
import { requireManager } from '@/lib/auth';
import { fmtDate, fmtMoney, fmtNumber } from '@/lib/labels';
import { lineTotal, quoteTotals } from '@/lib/quote';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireManager();
  const { data: q } = await supabase.from('quotes').select('*, projects(*), quote_lines(*)').eq('id', id)
    .order('created_at', { referencedTable: 'quote_lines' }).maybeSingle();
  if (!q) notFound();
  const { data: c } = await supabase.from('companies').select('*').eq('id', profile.company_id).single();
  const totals = quoteTotals(q.quote_lines);
  return (
    <div className="sheet">
      <Print back={`/chantiers/${q.project_id}/devis`} />
      <div className="between">
        <p><strong>{c.name}</strong><br />{c.address}<br />{c.registration}<br />{[c.phone, c.email].filter(Boolean).join(' · ')}</p>
        <p><strong>Client :</strong> {q.projects.client_name ?? '—'}<br /><strong>Chantier :</strong> {q.projects.name}<br />{q.projects.address}</p>
      </div>
      <h1>Devis {q.number}</h1>
      <p>Établi le {fmtDate(q.issue_date)} · valable jusqu’au {fmtDate(q.valid_until)}</p>
      <table>
        <thead><tr><th>Désignation</th><th className="n">Qté</th><th>Unité</th><th className="n">PU HT</th><th className="n">TVA</th><th className="n">Total HT</th></tr></thead>
        <tbody>
          {q.quote_lines.map((l: { id: string; designation: string; unit: string; quantity: number; unit_price: number; vat_rate: number }) => (
            <tr key={l.id}><td>{l.designation}</td><td className="n">{fmtNumber(l.quantity)}</td><td>{l.unit}</td><td className="n">{fmtMoney(l.unit_price)}</td><td className="n">{fmtNumber(l.vat_rate)} %</td><td className="n">{fmtMoney(lineTotal(l))}</td></tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={5} className="n">Total HT</td><td className="n">{fmtMoney(totals.ht)}</td></tr>
          {totals.vat.map((v) => <tr key={v.rate}><td colSpan={5} className="n">TVA {fmtNumber(v.rate)} % sur {fmtMoney(v.base)}</td><td className="n">{fmtMoney(v.amount)}</td></tr>)}
          <tr><td colSpan={5} className="n"><strong>Total TTC</strong></td><td className="n"><strong>{fmtMoney(totals.ttc)}</strong></td></tr>
        </tfoot>
      </table>
      {q.notes && <p style={{ whiteSpace: 'pre-wrap' }}>{q.notes}</p>}
      <div className="signatures"><div>L’entreprise</div><div>Le client — date, « Bon pour accord » et signature</div></div>
    </div>
  );
}
