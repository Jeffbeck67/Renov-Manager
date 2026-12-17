import { archiveZip, type ArchiveEntry } from '@/lib/archive-zip';
import { createClient } from '@/lib/supabase/server';
import { makeSignedReceptionPdf } from '@/lib/reception-pdf';
import type { SignedReceipt } from '@/lib/reception';

export const runtime = 'nodejs';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const objectName = /^(?!\.{1,2}$)[a-z0-9._-]+$/i;
const maximumPhotoCount = 500;
const maximumBytes = 50 * 1024 * 1024;
const pageSize = 100;
const encode = new TextEncoder();
const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

class ExportTooLarge extends Error {}

function issue(message: string, status: number) {
  return new Response(message, { status, headers: privateHeaders });
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const id = params.get('project') ?? '', format = params.get('format') ?? 'zip';
  const includePhotos = params.get('photos') !== '0';
  if (!uuid.test(id)) return issue('Chantier invalide.', 400);
  if (!['zip', 'json'].includes(format)) return issue('Format invalide.', 400);

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return issue('Connexion requise.', 401);
  const { data: memberships, error: roleError } = await db.from('memberships')
    .select('workspace_id').eq('user_id', user.id).eq('role', 'manager').eq('active', true);
  if (roleError || !memberships?.length) return issue('Accès refusé.', 403);
  const allowed = memberships.map(row => row.workspace_id);
  const { data: project, error: projectError } = await db.from('projects')
    .select('*').in('workspace_id', allowed).eq('id', id).maybeSingle();
  if (projectError || !project) return issue('Chantier inaccessible.', 404);

  const w = project.workspace_id;
  const exportedAt = new Date().toISOString();
  const data: Record<string, unknown> = { schema_version: 2, exported_at: exportedAt, project };
  const full = format === 'zip' && includePhotos;

  async function collect(query: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>) {
    const all: unknown[] = [];
    for (let start = 0; ; start += 500) {
      const result = await query(start, start + 499);
      if (result.error || !result.data) throw new Error('Données indisponibles');
      all.push(...result.data);
      if (result.data.length < 500) return all;
    }
  }

  try {
    const tables = ['materials', 'material_requests', 'project_finance', 'detailed_quotes', 'project_receptions', 'reception_reservations'] as const;
    const projectRows = (table: typeof tables[number] | 'tasks') => collect((a, b) => db.from(table)
      .select('*').eq('workspace_id', w).eq('project_id', id).order('id').range(a, b));
    const [rawTasks, ...otherRows] = await Promise.all([projectRows('tasks'), ...tables.map(projectRows)]);
    const tasks = rawTasks as { id: string; artisan_id: string | null }[];
    data.tasks = tasks;
    tables.forEach((key, index) => { data[key] = otherRows[index]; });
    const ids = tasks.map(task => task.id);
    const childTables = ['task_events', 'task_reports', 'task_quality_checks', 'task_dependencies'] as const;
    await Promise.all(childTables.map(async table => {
      const rows: unknown[] = [];
      for (let i = 0; i < ids.length; i += 100) {
        const part = ids.slice(i, i + 100);
        const field = table === 'task_dependencies' ? 'successor_id' : 'task_id';
        const sort = table === 'task_dependencies' ? 'predecessor_id' : table === 'task_quality_checks' ? 'check_index' : 'id';
        rows.push(...await collect((a, b) => db.from(table).select('*').eq('workspace_id', w)
          .in(field, part).order(field).order(sort).range(a, b)));
      }
      data[table] = rows;
    }));
    if (project.client_id) {
      const result = await db.from('clients').select('*').eq('workspace_id', w).eq('id', project.client_id).maybeSingle();
      if (result.error) throw new Error('Client indisponible');
      data.client = result.data;
    }
    const artisanIds = [...new Set(tasks.map(task => task.artisan_id).filter((value): value is string => !!value))];
    const people: unknown[] = [];
    for (let i = 0; i < artisanIds.length; i += 100) {
      const result = await db.from('artisans').select('id,name,active').eq('workspace_id', w).in('id', artisanIds.slice(i, i + 100));
      if (result.error) throw new Error('Artisans indisponibles');
      people.push(...(result.data ?? []));
    }
    data.artisans = people;
    const excluded = ['Identifiants de connexion', 'Liens et fichiers externes à Renov Manager'];
    if (!full) excluded.push('Fichiers des photographies');
    data.excluded = excluded;
    const filename = 'renov-chantier-' + id;
    if (format === 'json') return new Response(JSON.stringify(data, null, 2), {
      headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="' + filename + '.json"' },
    });

    const entries: ArchiveEntry[] = [];
    const images: { task_id: string; uploaded_by: string | null; original_name: string; archive_path: string; created_at: string | null }[] = [];
    let totalBytes = 0;
    const receptionIds = (data.project_receptions as { id: string }[]).map(row => row.id);
    const signedPdfs: { reception_id: string; signed_at: string; archive_path: string }[] = [];
    for (let i=0; i<receptionIds.length; i+=100) {
      const part = receptionIds.slice(i,i+100);
      const result = await db.from('reception_signed_records')
        .select('reception_id,signed_at,outcome,signatory_client,signatory_manager,client_signature,manager_signature,snapshot,content_hash')
        .eq('workspace_id',w).in('reception_id',part).order('reception_id');
      if (result.error) {
        if (['PGRST205','42P01'].includes(result.error.code)) break;
        throw new Error('PV signé indisponible');
      }
      for (const item of (result.data ?? []) as SignedReceipt[]) {
        if (!uuid.test(item.reception_id) || item.snapshot.project_id !== id) throw new Error('PV signé inattendu');
        const pdf = await makeSignedReceptionPdf(item);
        totalBytes += pdf.byteLength;
        if (totalBytes > maximumBytes) throw new ExportTooLarge();
        const path='receptions/PV-signe-'+item.reception_id+'.pdf';
        entries.push({name:path,data:pdf});
        signedPdfs.push({reception_id:item.reception_id,signed_at:item.signed_at,archive_path:path});
      }
    }
    data.signed_reception_pdfs = signedPdfs;
    if (full) {
      const bucket = db.storage.from('task-photos');
      const list = async function* (prefix: string) {
        for (let offset = 0; ; offset += pageSize) {
          const result = await bucket.list(prefix, { limit: pageSize, offset, sortBy: { column: 'name', order: 'asc' } });
          if (result.error || !result.data) throw new Error('Galerie indisponible');
          for (const row of result.data) {
            if (!objectName.test(row.name)) throw new Error('Nom de fichier inattendu');
            yield row;
          }
          if (result.data.length < pageSize) return;
        }
      };
      async function appendPhoto(prefix: string, name: string, taskId: string, uploadedBy: string | null, created: string | null, bytes: unknown) {
        if (images.length >= maximumPhotoCount || (typeof bytes === 'number' && totalBytes + bytes > maximumBytes)) {
          throw new ExportTooLarge();
        }
        const { data: photo, error } = await bucket.download(prefix + '/' + name);
        if (error || !photo) throw new Error('Photo indisponible');
        totalBytes += photo.size;
        if (totalBytes > maximumBytes) throw new ExportTooLarge();
        const ext = name.match(/\.(jpe?g|png|webp|heic|heif|avif|gif)$/i)?.[1]?.toLowerCase() ?? 'bin';
        const archivePath = 'photos/' + taskId + '/' + String(images.length + 1).padStart(3, '0') + '.' + ext;
        images.push({ task_id: taskId, uploaded_by: uploadedBy, original_name: name, archive_path: archivePath, created_at: created });
        entries.push({ name: archivePath, data: new Uint8Array(await photo.arrayBuffer()) });
      }
      for (const taskId of ids) {
        if (!uuid.test(w) || !uuid.test(taskId)) throw new Error('Dossier photo invalide');
        const prefix = w + '/' + taskId;
        for await (const item of list(prefix)) {
          if (item.id) {
            await appendPhoto(prefix, item.name, taskId, null, item.created_at, item.metadata?.size);
            continue;
          }
          if (!uuid.test(item.name)) continue;
          const folder = prefix + '/' + item.name;
          for await (const photo of list(folder)) {
            if (photo.id) await appendPhoto(folder, photo.name, taskId, item.name, photo.created_at, photo.metadata?.size);
          }
        }
      }
    }
    data.photos = images;
    const summary = [
      'RENOV MANAGER — Archive de chantier', '', 'Chantier : ' + project.name,
      'État : ' + project.status, 'Export : ' + exportedAt, '',
      'dossier.json : fiche, client, tâches et planning, rapports, matériel, devis, réception, réserves et données financières.',
      'Les procédures utilisées sont conservées lorsqu’un instantané est inscrit sur la tâche.',
      full ? 'Photos : fichiers de la galerie privée et leur correspondance dans dossier.json.' : 'Photos : non demandées pour cet export.',
      'Les PV signés disponibles sont inclus dans le dossier receptions/. Les devis et les PV non signés sont inclus sous forme de données.',
      'Le ZIP n’inclut pas les fichiers externes et ne remplace pas une sauvegarde technique.',
    ].join('\n');
    entries.unshift({ name: 'dossier.json', data: encode.encode(JSON.stringify(data, null, 2)) });
    entries.unshift({ name: 'Lisez-moi.txt', data: encode.encode(summary) });
    if (entries[0].data.length + entries[1].data.length + totalBytes > maximumBytes) throw new ExportTooLarge();
    return new Response(archiveZip(entries), {
      headers: { ...privateHeaders, 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="' + filename + '.zip"' },
    });
  } catch (error) {
    if (error instanceof ExportTooLarge) {
      return issue('Le dossier dépasse 50 Mo ou 500 photos. Revenez dans les archives pour télécharger le ZIP sans photos.', 413);
    }
    return issue('Export incomplet : aucune archive générée. Réessayez.', 500);
  }
}
