import { Delete } from '@/components/Delete';
import { Notice } from '@/components/Notice';
import { Submit } from '@/components/Submit';
import { getProject } from '@/lib/data';
import { fmtNumber, UNITS } from '@/lib/labels';
import { addQuantity } from '../../../actions';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { supabase, isManager } = await getProject(id);
  const { data: rows } = await supabase.from('quantities').select('*').eq('project_id', id).order('created_at');
  const path = `/chantiers/${id}/metre`;
  const n = (v: number | null) => (v === null ? '—' : fmtNumber(v));
  return (
    <>
      <Notice q={await searchParams} />
      {isManager && (
        <form action={addQuantity} className="card stack">
          <input type="hidden" name="project_id" value={id} />
          <div className="grid">
            <label>Désignation<input name="designation" required /></label>
            <label>Unité<select name="unit" defaultValue="m²">{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
            <label>Nombre<input name="count" inputMode="decimal" defaultValue="1" /></label>
            <label>Longueur (m)<input name="length" inputMode="decimal" /></label>
            <label>Largeur (m)<input name="width" inputMode="decimal" /></label>
            <label>Hauteur (m)<input name="height" inputMode="decimal" /></label>
          </div>
          <p className="muted">Quantité = nombre × longueur × largeur × hauteur (les cases vides sont ignorées).</p>
          <Submit>Ajouter au métré</Submit>
        </form>
      )}
      <section className="card">
        {!rows?.length ? <p className="muted">Aucune ligne de métré.</p> : (
          <table>
            <thead><tr><th>Désignation</th><th className="n">Nb</th><th className="n">L</th><th className="n">l</th><th className="n">H</th><th className="n">Quantité</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.designation}</td><td className="n">{n(r.count)}</td><td className="n">{n(r.length)}</td><td className="n">{n(r.width)}</td><td className="n">{n(r.height)}</td>
                  <td className="n"><strong>{n(r.quantity)} {r.unit}</strong></td>
                  <td>{isManager && <Delete table="quantities" id={r.id} back={path} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
