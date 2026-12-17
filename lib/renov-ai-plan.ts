export type Mode = 'existing' | 'new';
export type Row = {
  template_id: string | null;
  version: number | null;
  title: string;
  quantity: number | null;
  notes: string;
  generate: boolean;
};
export type ProjectDraft = { name: string; address: string; description: string };
export type Template = { id: string; name: string; version: number; category?: string; unit?: string };
export const emptyProject = { name: '', address: '', description: '' };
export const maxRows = 50;
export const maxDescription = 6000;
export const maxProjectDescription = 2000;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function isProjectId(value: unknown): value is string {
  return typeof value === 'string' && uuid.test(value);
}
export function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function clipped(value: unknown, length: number) {
  return typeof value === 'string' ? value.trim().slice(0, length) : '';
}

export function previewPlan(raw: unknown, mode: Mode, templates: Template[]) {
  const output = asRecord(raw);
  if (!Array.isArray(output.rows) || output.rows.length > maxRows) throw Error('format');
  const catalogue = new Map(templates.map(t => [t.id, t]));
  const rows: Row[] = [];
  const warnings = Array.isArray(output.warnings)
    ? output.warnings.map(x => clipped(x, 500)).filter(Boolean).slice(0, 20) : [];
  for (const candidate of output.rows) {
    const row = asRecord(candidate);
    const template = typeof row.template_id === 'string' ? catalogue.get(row.template_id) : undefined;
    const quantity = typeof row.quantity === 'number' && row.quantity >= .001 && row.quantity <= 1000000
      ? Math.round(row.quantity * 1000) / 1000 : null;
    const title = template?.name ?? clipped(row.title, 250);
    const notes = clipped(row.notes, 1000);
    if (!title || (row.template_id != null && !template) || (mode === 'existing' && (!template || quantity === null))) continue;
    rows.push({
      template_id: template?.id ?? null,
      version: template?.version ?? null,
      title, quantity: template ? quantity : null, generate: Boolean(template && quantity !== null), notes,
    });
  }
  if (rows.length !== output.rows.length) warnings.push('Des lignes sans modèle ou sans quantité exploitable ont été écartées.');
  const project = asRecord(output.project);
  return { rows, warnings, project: mode === 'new' ? {
    name: clipped(project.name, 250),
    address: '',
    description: clipped(project.description, maxProjectDescription),
  } : null };
}

export function validRows(value: unknown, mode: Mode): value is Row[] {
  return Array.isArray(value) && value.length <= maxRows && (mode === 'new' || value.length > 0) && value.every(candidate => {
    const row = asRecord(candidate);
    if (typeof row.title !== 'string' || !row.title.trim() || row.title.length > 250 ||
        typeof row.notes !== 'string' || row.notes.length > 1000 || typeof row.generate !== 'boolean') return false;
    if (row.template_id === null) return mode === 'new' && row.version === null && row.quantity === null && !row.generate;
    if (!isProjectId(row.template_id) || !Number.isSafeInteger(row.version) || Number(row.version) < 1) return false;
    if (row.quantity === null) return mode === 'new';
    return typeof row.quantity === 'number' && Number.isFinite(row.quantity) && row.quantity >= .001 && row.quantity <= 1000000;
  });
}
