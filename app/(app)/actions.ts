'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireCompany, requireManager } from '@/lib/auth';
import { check, fail, num, opt, str } from '@/lib/form';
import { DEFAULT_STAGES } from '@/lib/labels';
import { suggestMaterials, TRADES } from '@/lib/materials';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(f: FormData, k: string): string {
  const v = str(f, k);
  if (!UUID.test(v)) fail('/', 'Identifiant invalide.');
  return v;
}
function done(path: string): never {
  revalidatePath(path);
  redirect(path);
}
function numbers(f: FormData, path: string, ...keys: string[]) {
  return keys.map((k) => {
    const v = num(f, k);
    if (Number.isNaN(v)) fail(path, 'Nombre invalide.');
    return v;
  });
}

/* Chantiers */
function projectFields(f: FormData) {
  return {
    name: str(f, 'name'), client_name: opt(f, 'client_name'), address: opt(f, 'address'),
    start_date: opt(f, 'start_date'), end_date: opt(f, 'end_date'),
  };
}
export async function createProject(f: FormData) {
  const { supabase } = await requireManager();
  const { data } = check(await supabase.from('projects').insert(projectFields(f)).select('id').single(), '/');
  const project_id = data!.id as string;
  check(await supabase.from('stages').insert(DEFAULT_STAGES.map((name, position) => ({ project_id, name, position }))), `/chantiers/${project_id}`);
  done(`/chantiers/${project_id}`);
}
export async function updateProject(f: FormData) {
  const { supabase } = await requireManager();
  const pid = id(f, 'id'), path = `/chantiers/${pid}`;
  check(await supabase.from('projects').update({ ...projectFields(f), status: str(f, 'status') }).eq('id', pid).select('id'), path);
  done(path);
}
export async function addStage(f: FormData) {
  const { supabase } = await requireManager();
  const project_id = id(f, 'project_id'), path = `/chantiers/${project_id}/photos`;
  check(await supabase.from('stages').insert({ project_id, name: str(f, 'name'), position: 100 }), path);
  done(path);
}

/* Tâches */
function taskFields(f: FormData, path: string) {
  const [estimated_hours] = numbers(f, path, 'estimated_hours');
  const trade = str(f, 'trade');
  return {
    title: str(f, 'title'), description: opt(f, 'description'), priority: str(f, 'priority'),
    start_date: opt(f, 'start_date'), due_date: opt(f, 'due_date'), estimated_hours,
    trade: Object.hasOwn(TRADES, trade) ? trade : 'autre',
    assignee_id: opt(f, 'assignee_id'), stage_id: opt(f, 'stage_id'),
  };
}
export async function createTask(f: FormData) {
  const { supabase } = await requireManager();
  const project_id = id(f, 'project_id'), path = `/chantiers/${project_id}`;
  const fields = taskFields(f, path);
  const { data } = check(await supabase.from('tasks').insert({ ...fields, project_id }).select('id').single(), path);
  const task_id = data!.id as string;
  // Checklist matériel générée d'après le métier
  check(await supabase.from('task_materials').insert(suggestMaterials(fields.trade).map((label) => ({ task_id, label }))), `/taches/${task_id}`);
  done(path);
}
export async function updateTask(f: FormData) {
  const { supabase } = await requireManager();
  const tid = id(f, 'id'), path = `/taches/${tid}`;
  check(await supabase.from('tasks').update(taskFields(f, path)).eq('id', tid).select('id'), path);
  done(path);
}
export async function setTaskStatus(f: FormData) {
  const { supabase } = await requireCompany();
  const tid = id(f, 'id'), path = `/taches/${tid}`;
  check(await supabase.from('tasks').update({ status: str(f, 'status') }).eq('id', tid).select('id'), path);
  done(path);
}
export async function addMaterial(f: FormData) {
  const { supabase } = await requireManager();
  const task_id = id(f, 'task_id'), path = `/taches/${task_id}`;
  check(await supabase.from('task_materials').insert({ task_id, label: str(f, 'label') }), path);
  done(path);
}
export async function toggleMaterial(f: FormData) {
  const { supabase } = await requireCompany();
  const path = `/taches/${id(f, 'task_id')}`;
  check(await supabase.from('task_materials').update({ checked: str(f, 'checked') === 'true' }).eq('id', id(f, 'id')).select('id'), path);
  done(path);
}
export async function addLink(f: FormData) {
  const { supabase } = await requireCompany();
  const task_id = id(f, 'task_id'), path = `/taches/${task_id}`;
  const url = str(f, 'url');
  if (!/^https?:\/\//i.test(url)) fail(path, 'Le lien doit commencer par http:// ou https://');
  check(await supabase.from('attachments').insert({ task_id, kind: 'link', url, name: str(f, 'name') || url }), path);
  done(path);
}

/* Suppressions (les règles RLS décident qui peut) */
const DELETABLE = ['projects', 'tasks', 'task_materials', 'attachments', 'photos', 'quantities', 'quotes', 'quote_lines', 'receptions', 'reserves', 'stages', 'invitations'];
export async function remove(f: FormData) {
  const { supabase } = await requireCompany();
  const table = str(f, 'table'), back = str(f, 'back');
  const path = /^\/[a-z0-9/-]*$/i.test(back) && !back.startsWith('//') ? back : '/';
  if (!DELETABLE.includes(table)) fail(path, 'Suppression impossible.');
  const rowId = id(f, 'id');
  // Fichiers liés à effacer du stockage après la suppression
  let files: string[] = [];
  if (table === 'photos' || table === 'attachments') {
    const { data } = await supabase.from(table).select('storage_path').eq('id', rowId);
    files = (data ?? []).map((r) => r.storage_path).filter(Boolean);
  } else if (table === 'tasks') {
    const { data } = await supabase.from('attachments').select('storage_path').eq('task_id', rowId);
    files = (data ?? []).map((r) => r.storage_path).filter(Boolean);
  } else if (table === 'projects') {
    const photos = await supabase.from('photos').select('storage_path').eq('project_id', rowId);
    const docs = await supabase.from('attachments').select('storage_path, tasks!inner(project_id)').eq('tasks.project_id', rowId);
    files = [...(photos.data ?? []), ...(docs.data ?? [])].map((r) => r.storage_path).filter(Boolean);
  }
  check(await supabase.from(table).delete().eq('id', rowId).select('id'), path);
  if (files.length) await supabase.storage.from('chantier').remove(files);
  done(path);
}

/* Métré */
export async function addQuantity(f: FormData) {
  const { supabase } = await requireManager();
  const project_id = id(f, 'project_id'), path = `/chantiers/${project_id}/metre`;
  const [count, length, width, height] = numbers(f, path, 'count', 'length', 'width', 'height');
  check(await supabase.from('quantities').insert({ project_id, designation: str(f, 'designation'), unit: str(f, 'unit'), count: count ?? 1, length, width, height }), path);
  done(path);
}

/* Devis */
export async function createQuote(f: FormData) {
  const { supabase } = await requireManager();
  const project_id = id(f, 'project_id'), path = `/chantiers/${project_id}/devis`;
  const year = new Date().getFullYear();
  const last = await supabase.from('quotes').select('number').like('number', `D-${year}-%`).order('number', { ascending: false }).limit(1);
  const n = Number(last.data?.[0]?.number.split('-')[2] ?? 0) + 1;
  const valid = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const { data } = check(await supabase.from('quotes').insert({ project_id, number: `D-${year}-${String(n).padStart(4, '0')}`, valid_until: valid }).select('id').single(), path);
  if (str(f, 'from_quantities') === 'on') {
    const items = await supabase.from('quantities').select('designation, unit, quantity').eq('project_id', project_id).order('created_at');
    if (items.data?.length) check(await supabase.from('quote_lines').insert(items.data.map((i) => ({ ...i, quote_id: data!.id }))), path);
  }
  done(path);
}
export async function updateQuote(f: FormData) {
  const { supabase } = await requireManager();
  const path = `/chantiers/${id(f, 'project_id')}/devis`;
  check(await supabase.from('quotes').update({ status: str(f, 'status'), valid_until: opt(f, 'valid_until'), notes: opt(f, 'notes') }).eq('id', id(f, 'id')).select('id'), path);
  done(path);
}
export async function saveLine(f: FormData) {
  const { supabase } = await requireManager();
  const path = `/chantiers/${id(f, 'project_id')}/devis`;
  const [quantity, unit_price, vat_rate] = numbers(f, path, 'quantity', 'unit_price', 'vat_rate');
  const line = { designation: str(f, 'designation'), unit: str(f, 'unit'), quantity: quantity ?? 0, unit_price: unit_price ?? 0, vat_rate: vat_rate ?? 0 };
  check(str(f, 'id')
    ? await supabase.from('quote_lines').update(line).eq('id', id(f, 'id')).select('id')
    : await supabase.from('quote_lines').insert({ ...line, quote_id: id(f, 'quote_id') }), path);
  done(path);
}

/* Réception */
export async function createReception(f: FormData) {
  const { supabase } = await requireManager();
  const project_id = id(f, 'project_id'), path = `/chantiers/${project_id}/reception`;
  check(await supabase.from('receptions').insert({
    project_id, reception_date: str(f, 'reception_date'), participants: opt(f, 'participants'),
    decision: str(f, 'decision'), observations: opt(f, 'observations'),
  }), path);
  if (str(f, 'decision') !== 'refusee') check(await supabase.from('projects').update({ status: 'receptionne' }).eq('id', project_id).select('id'), path);
  done(path);
}
export async function addReserve(f: FormData) {
  const { supabase } = await requireManager();
  const path = `/chantiers/${id(f, 'project_id')}/reception`;
  check(await supabase.from('reserves').insert({ reception_id: id(f, 'reception_id'), description: str(f, 'description'), due_date: opt(f, 'due_date') }), path);
  done(path);
}
export async function liftReserve(f: FormData) {
  const { supabase } = await requireManager();
  const path = `/chantiers/${id(f, 'project_id')}/reception`;
  check(await supabase.from('reserves').update({ lifted_at: new Date().toISOString().slice(0, 10) }).eq('id', id(f, 'id')).select('id'), path);
  done(path);
}

/* Équipe, entreprise, profil */
export async function invite(f: FormData) {
  const { supabase } = await requireManager();
  const email = str(f, 'email').toLowerCase();
  check(await supabase.from('invitations').insert({ email, role: str(f, 'role') }), '/equipe');
  done('/equipe');
}
export async function setRole(f: FormData) {
  const { supabase } = await requireManager();
  check(await supabase.rpc('set_member_role', { p_user: id(f, 'user_id'), p_role: str(f, 'role') }), '/equipe');
  done('/equipe');
}
export async function removeMember(f: FormData) {
  const { supabase } = await requireManager();
  check(await supabase.rpc('remove_member', { p_user: id(f, 'user_id') }), '/equipe');
  done('/equipe');
}
export async function updateCompany(f: FormData) {
  const { supabase, profile } = await requireManager();
  check(await supabase.from('companies').update({
    name: str(f, 'name'), address: opt(f, 'address'), registration: opt(f, 'registration'), phone: opt(f, 'phone'), email: opt(f, 'email'),
  }).eq('id', profile.company_id).select('id'), '/entreprise');
  done('/entreprise');
}
export async function updateProfile(f: FormData) {
  const { supabase, profile } = await requireCompany();
  check(await supabase.from('profiles').update({ full_name: str(f, 'full_name') }).eq('id', profile.id).select('id'), '/profil');
  done('/profil');
}
