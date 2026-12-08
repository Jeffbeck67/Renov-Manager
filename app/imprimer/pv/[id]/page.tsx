import { notFound } from 'next/navigation';
import { Print } from '@/components/Print';
import { requireCompany } from '@/lib/auth';
import { DECISION, fmtDate } from '@/lib/labels';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireCompany();
  const { data: r } = await supabase.from('receptions').select('*, projects(*), reserves(*)').eq('id', id)
    .order('created_at', { referencedTable: 'reserves' }).maybeSingle();
  if (!r) notFound();
  const { data: c } = await supabase.from('companies').select('*').eq('id', profile.company_id).single();
  const pre = { whiteSpace: 'pre-wrap' as const };
  return (
    <div className="sheet">
      <Print back={`/chantiers/${r.project_id}/reception`} />
      <h1>Procès-verbal de réception des travaux</h1>
      <p><strong>Entreprise :</strong> {c.name} {c.registration && `(${c.registration})`}<br />{c.address}</p>
      <p><strong>Maître d’ouvrage :</strong> {r.projects.client_name ?? '……………………'}<br />
        <strong>Chantier :</strong> {r.projects.name}<br /><strong>Adresse :</strong> {r.projects.address ?? '……………………'}</p>
      <p><strong>Date de réception :</strong> {fmtDate(r.reception_date)}</p>
      {r.participants && <><h2>Personnes présentes</h2><p style={pre}>{r.participants}</p></>}
      <h2>Décision</h2>
      <p>Après examen des travaux, le maître d’ouvrage prononce : <strong>{DECISION[r.decision as keyof typeof DECISION].toLowerCase()}</strong>.</p>
      {r.reserves.length > 0 && (
        <>
          <h2>Réserves</h2>
          <table>
            <thead><tr><th>N°</th><th>Réserve</th><th>À lever avant le</th><th>Levée le</th></tr></thead>
            <tbody>
              {r.reserves.map((s: { id: string; description: string; due_date: string | null; lifted_at: string | null }, i: number) => (
                <tr key={s.id}><td>{i + 1}</td><td>{s.description}</td><td>{fmtDate(s.due_date)}</td><td>{fmtDate(s.lifted_at)}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {r.observations && <><h2>Observations</h2><p style={pre}>{r.observations}</p></>}
      <p>Fait à ……………………, le ……………………, en deux exemplaires.</p>
      <div className="signatures"><div>Le maître d’ouvrage</div><div>L’entreprise</div></div>
    </div>
  );
}
