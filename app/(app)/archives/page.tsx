import {Tr} from '@/components/Language';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import ManagerNav from '@/components/ManagerNav';
import { archiveYears, matchesArchive } from '@/lib/archive-filters';
import { createClient } from '@/lib/supabase/server';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const taskStatus: Record<string, string> = { todo: 'À faire', doing: 'Commencée', done: 'Terminée' };
type ArchiveTask = { id: string; project_id: string; title: string; status: string; validated_at: string | null; start_date: string | null; end_date: string | null };
type ArchiveReception = { id: string; project_id: string; visit_date: string | null; status: string };
type ArchiveClient = { id: string; name: string };
const fmtDate = (date: string | null) => date ? date.slice(0, 10).split('-').reverse().join('/') : '—';

async function session() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/connexion');
  const { data } = await db.from('memberships').select('workspace_id')
    .eq('user_id', user.id).eq('role', 'manager').eq('active', true)
    .order('workspace_id').limit(1).maybeSingle();
  if (!data) redirect('/interventions');
  return { db, w: data.workspace_id };
}

async function restore(form: FormData) {
  'use server';
  const { db, w } = await session();
  const id = String(form.get('id') ?? '');
  if (form.get('confirm') !== 'yes' || !uuid.test(id)) redirect('/archives?erreur=confirmation');
  const { data, error } = await db.from('projects').update({ status: 'preparation' })
    .eq('workspace_id', w).eq('id', id).in('status', ['closed', 'archived']).select('id').maybeSingle();
  redirect(error || !data ? '/archives?erreur=reactivation' : '/archives?restored=1');
}

async function pages<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const result = await read(from, from + 499);
    if (result.error || !result.data) return null;
    rows.push(...result.data);
    if (result.data.length < 500) return rows;
  }
}

function DownloadLinks({ id }: { id: string }) {
  const url = '/api/chantier-export?project=' + id;
  return <div className="rm-form-actions">
    <a className="rm-primary" href={url}><Tr text={"Télécharger le ZIP"}/></a>
    <a href={url + '&photos=0'}><Tr text={"ZIP sans photos"}/></a>
  </div>;
}

export default async function Archives({ searchParams }: {
  searchParams: Promise<{ erreur?: string; restored?: string; q?: string; annee?: string; dossier?: string }>;
}) {
  const { db, w } = await session();
  const params = await searchParams;
  const query = typeof params.q === 'string' ? params.q.trim().slice(0, 120) : '';
  const year = typeof params.annee === 'string' && /^\d{4}$/.test(params.annee) ? params.annee : '';
  const detail = typeof params.dossier === 'string' && uuid.test(params.dossier) ? params.dossier : '';
  const options = new URLSearchParams();
  if (query) options.set('q', query);
  if (year) options.set('annee', year);
  const back = '/archives' + (options.size ? '?' + options : '');
  const detailUrl = (id: string) => {
    const updated = new URLSearchParams(options);
    updated.set('dossier', id);
    return '/archives?' + updated;
  };

  const projects = await pages((a, b) => {
    let q = db.from('projects').select('id,name,address,status,description,client_id')
      .eq('workspace_id', w).in('status', ['closed', 'archived']);
    if (detail) q = q.eq('id', detail);
    return q.order('name').order('id').range(a, b);
  });

  async function loadRecords() {
    if (!projects) return null;
    const ids = projects.map(project => project.id);
    const clients = [...new Set(projects.map(project => project.client_id).filter(Boolean))];
    function chunks<T>(values: T[]) {
      return Array.from({ length: Math.ceil(values.length / 100) }, (_, index) => values.slice(index * 100, index * 100 + 100));
    }
    const pGroups = chunks(ids), cGroups = chunks(clients);
    const allTasks: ArchiveTask[] = [], allReceptions: ArchiveReception[] = [], allClients: ArchiveClient[] = [];
    for (const ids of pGroups) {
      const [tasks, receptions] = await Promise.all([
        pages<ArchiveTask>((a, b) => db.from('tasks').select('id,project_id,title,status,validated_at,start_date,end_date')
          .eq('workspace_id', w).in('project_id', ids).order('id').range(a, b)),
        pages<ArchiveReception>((a, b) => db.from('project_receptions').select('id,project_id,visit_date,status')
          .eq('workspace_id', w).in('project_id', ids).order('id').range(a, b)),
      ]);
      if (!tasks || !receptions) return null;
      allTasks.push(...tasks);
      allReceptions.push(...receptions);
    }
    for (const ids of cGroups) {
      const result = await db.from('clients').select('id,name').eq('workspace_id', w).in('id', ids);
      if (result.error) return null;
      allClients.push(...(result.data ?? []));
    }
    const clientNames = new Map<string, string>(allClients.map(client => [client.id, client.name]));
    return projects.map(project => {
      const tasks = allTasks.filter(task => task.project_id === project.id)
        .sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? '') || a.title.localeCompare(b.title, 'fr'));
      const receptions = allReceptions.filter(reception => reception.project_id === project.id)
        .sort((a, b) => (a.visit_date ?? '').localeCompare(b.visit_date ?? ''));
      const years = archiveYears([...tasks.flatMap(task => [task.start_date, task.end_date]), ...receptions.map(reception => reception.visit_date)]);
      return { ...project, client: clientNames.get(project.client_id), years, tasks, receptions };
    });
  }

  const records = await loadRecords();
  const years = [...new Set(records?.flatMap(record => record.years) ?? [])].sort().reverse();
  const matches = records?.filter(record => detail || matchesArchive(record, query, year)) ?? [];

  return <div className="rm-workspace">
    <ManagerNav active="archives" />
    <div className="rm-content stack" style={{ maxWidth: 1120 }}>
      <header className="rm-heading">
        <div><p className="rm-eyebrow"><Tr text={"ORGANISATION"}/></p><h1><Tr text={"Archives des chantiers"}/></h1>
          <p><Tr text={"Consultez et exportez les dossiers terminés ou archivés."}/></p></div>
        <Link href={detail ? back : '/?view=dashboard'}><Tr text={detail ? 'Retour aux archives' : 'Tableau de bord'}/></Link>
      </header>
      {params.erreur && <p role="alert" className="notice error">{params.erreur === 'confirmation'
        ? 'Confirmez la réactivation du chantier.' : 'Le chantier n’a pas pu être réactivé.'}</p>}
      {params.restored && <p role="status" className="notice"><Tr text={"Chantier réactivé en préparation."}/></p>}
      {!detail && <form method="get" className="rm-panel stack">
        <div className="grid">
          <label>Rechercher un chantier, un client ou une adresse
            <input name="q" defaultValue={query} maxLength={120} placeholder="Ex. Salle de bain ou Mme Martin" />
          </label>
          <label><Tr text={"Année des travaux ou de la réception"}/><select name="annee" defaultValue={year}>
            <option value=""><Tr text={"Toutes les années"}/></option>
            {year && !years.includes(year) && <option value={year}>{year}</option>}
            {years.map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>
        </div>
        <div className="rm-form-actions"><button type="submit" className="rm-primary"><Tr text={"Rechercher"}/></button>
          {(query || year) && <Link href="/archives"><Tr text={"Effacer les filtres"}/></Link>}</div>
      </form>}
      {!records && <p role="alert"><Tr text={"Archives indisponibles. Réessayez."}/></p>}
      {records && !matches.length && <section className="rm-panel">
        {detail ? 'Ce dossier n’est pas accessible dans les archives.' : query || year
          ? 'Aucun dossier ne correspond à ces filtres.' : 'Aucun chantier archivé ou terminé.'}
      </section>}
      {matches.map(record => <section className="rm-panel stack" key={record.id}>
        <div className="between">
          <h2>{record.name}</h2><span className="rm-pill"><Tr text={record.status === 'archived' ? 'Archivé' : 'Terminé'}/></span>
        </div>
        {record.client && <p><Tr text={"Client :"}/> {record.client}</p>}
        {record.address && <p>{record.address}</p>}
        {!!record.years.length && <p>Travaux ou réception : {record.years.join(', ')}</p>}
        <p>{record.tasks.filter(task => task.status === 'done' && task.validated_at).length}/{record.tasks.length} tâches validées</p>
        {!detail && <Link href={detailUrl(record.id)}><Tr text={"Consulter le dossier"}/></Link>}
        <DownloadLinks id={record.id} />
        {detail ? <>
          {record.description && <p>{record.description}</p>}
          <h3><Tr text={"Tâches et planning"}/></h3>
          {!record.tasks.length && <p><Tr text={"Aucune tâche."}/></p>}
          {!!record.tasks.length && <ul>
            {record.tasks.map(task => <li key={task.id}>
              <strong>{task.title}</strong> · {taskStatus[task.status] ?? task.status}
              {(task.start_date || task.end_date) && <> · {fmtDate(task.start_date)} – {fmtDate(task.end_date)}</>}
              {task.validated_at && <> · Validée le {fmtDate(task.validated_at)}</>}
              {' · '}<Link href={'/photos?task=' + task.id}><Tr text={"Photos"}/></Link>
            </li>)}
          </ul>}
          <h3><Tr text={"Réception"}/></h3>
          {!record.receptions.length && <p><Tr text={"Aucune réception enregistrée."}/></p>}
          {record.receptions.map(reception => <p key={reception.id}>
            <Link href={'/documents?type=reception&project=' + record.id + '&reception=' + reception.id}>PV de réception du {fmtDate(reception.visit_date)}</Link>
          </p>)}
        </> : <details>
          <summary><Tr text={"Réactiver ce chantier"}/></summary>
          <form action={restore} className="stack">
            <input type="hidden" name="id" value={record.id} />
            <label className="check"><input type="checkbox" name="confirm" value="yes" required /><Tr text={"Je confirme la remise en préparation, sans modifier les tâches ni les documents existants."}/></label>
            <button type="submit" className="secondary"><Tr text={"Réactiver"}/></button>
          </form>
        </details>}
      </section>)}
      <p className="muted"><Tr text={"L’export contient des données confidentielles. Le ZIP complet inclut les photos de Renov Manager, jusqu’à 500 photos et 50 Mo au total."}/></p>
    </div>
  </div>;
}
