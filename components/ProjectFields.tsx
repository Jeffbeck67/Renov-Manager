type P = { name?: string; client_name?: string | null; address?: string | null; start_date?: string | null; end_date?: string | null };
export function ProjectFields({ p = {} }: { p?: P }) {
  return (
    <>
      <label>Nom du chantier<input name="name" required maxLength={200} defaultValue={p.name} /></label>
      <label>Client (maître d’ouvrage)<input name="client_name" defaultValue={p.client_name ?? ''} /></label>
      <label>Adresse<input name="address" defaultValue={p.address ?? ''} /></label>
      <label>Début<input type="date" name="start_date" defaultValue={p.start_date ?? ''} /></label>
      <label>Fin prévue<input type="date" name="end_date" defaultValue={p.end_date ?? ''} /></label>
    </>
  );
}
