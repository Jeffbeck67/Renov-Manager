import {allRows,inBatches} from '@/lib/paged';
import {preferredWorkspace} from '@/lib/workspace';
import {Tr,CatalogText} from '@/components/Language';
import Link from 'next/link';
import {cookies} from 'next/headers';
import {normalizeLocale,translate} from '@/lib/i18n';
import { redirect } from 'next/navigation';
import { cache, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/server';
import { Submit } from '@/components/Submit';
import TaskPhotoUpload from '@/components/TaskPhotoUpload';
import ReceptionButton from '@/components/ReceptionButton';
import SimpleHeader from './simple-header';
import styles from './simple.module.css';

const path = '/mode-simple';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
type Project = { id: string; name: string; address: string | null; status: string };
type Task = { id: string; workspace_id: string; project_id: string; artisan_id: string | null; title: string; description: string | null; status: string; start_date: string | null; end_date: string | null; validated_at: string | null; version: number };
const statusLabel = (t: Task) => t.status === 'done' ? t.validated_at ? 'Validée' : 'À valider' : t.status === 'doing' ? 'En cours' : 'À faire';
const todayParis = () => new Intl.DateTimeFormat('fr-CA', {timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());

const session = cache(async () => {
  const db = await createClient();
  const {data:{user}} = await db.auth.getUser();
  if (!user) redirect('/connexion');
  return {db,user};
});

async function act(form: FormData) {
  'use server';
  const {db,user} = await session();
  const read = (key: string) => String(form.get(key) ?? '');
  const id = read('id'), workspace = read('workspace'), project = read('project'), action = read('action');
  const version = Number(read('version'));
  const query = new URLSearchParams();
  if (uuid.test(project)) { query.set('section','chantiers'); query.set('chantier',project); }
  const finish = (ok: boolean): never => {
    query.set(ok ? 'ok' : 'erreur','1');
    redirect(path+'?'+query.toString());
  };
  if (!uuid.test(id) || !uuid.test(workspace) || !/^\d+$/.test(read('version')) || !Number.isSafeInteger(version)) return finish(false);
  if (action === 'validate') {
    const membership = await db.from('memberships').select('workspace_id').eq('workspace_id',workspace)
      .eq('user_id',user.id).eq('role','manager').eq('active',true).maybeSingle();
    if (membership.error || !membership.data) return finish(false);
    const result = await db.from('tasks').update({validated_at:new Date().toISOString()}).eq('id',id)
      .eq('workspace_id',workspace).eq('version',version).eq('status','done').is('validated_at',null).select('id').maybeSingle();
    return finish(!result.error && Boolean(result.data));
  }
  if (action !== 'doing' && action !== 'done') return finish(false);
  const result = await db.rpc('artisan_advance_task',{p_workspace:workspace,p_task:id,p_version:version,p_status:action});
  return finish(!result.error);
}

function Group({title, rows, empty}: {title:string; rows:ReactNode[]; empty:string}) {
  return <section className={styles.section}><h2>{title} <small>({rows.length})</small></h2>
    <div className={styles.cards}>{rows.length ? rows : <p className={styles.empty}><Tr text={empty}/></p>}</div>
  </section>;
}

export default async function Simple({searchParams}: {
  searchParams: Promise<{section?:string; chantier?:string; erreur?:string; ok?:string}>;
}) {
  const {db,user} = await session();
  const q = await searchParams;
  const locale=normalizeLocale((await cookies()).get('rm_locale')?.value);
  await db.rpc('accept_artisan_invites');
  const memberships = await allRows(db.from('memberships').select('workspace_id,role').eq('user_id',user.id).eq('active',true).order('workspace_id').order('user_id'));
  if (memberships.error) return <p role="alert" className="notice error"><Tr text={"Impossible de charger votre espace. Réessayez."}/></p>;
  const memberRows = memberships.data ?? [];
  const chosen=await preferredWorkspace(user.id);
  const manager = memberRows.find(m=>m.role==='manager'&&(!chosen||chosen===m.workspace_id));
  const projectsView = Boolean(manager && q.section==='chantiers');
  const header = <SimpleHeader manager={Boolean(manager)} title={projectsView?'Chantiers':manager?'À faire':'Mes tâches'}
    caption={projectsView?'Les travaux en plusieurs étapes.':manager?'Ce qui demande votre attention.':'Ce qui vous est assigné.'}
    section={projectsView?'projects':'home'}/>;
  const artisans = manager
    ? await allRows(db.from('artisans').select('id,workspace_id,name').eq('workspace_id',manager.workspace_id).order('id'))
    : await allRows(db.from('artisans').select('id,workspace_id,name').eq('user_id',user.id).eq('active',true).order('id'));
  const allowed = (artisans.data ?? []).filter(a=>memberRows.some(m=>m.workspace_id===a.workspace_id));
  const fields = 'id,workspace_id,project_id,artisan_id,title,description,status,start_date,end_date,validated_at,version';
  const [taskResult, projectResult] = manager ? await Promise.all([
    allRows(db.from('tasks').select(fields).eq('workspace_id',manager.workspace_id).order('end_date',{nullsFirst:false}).order('id')),
    allRows(db.from('projects').select('id,name,address,status').eq('workspace_id',manager.workspace_id).order('name').order('id'))])
    : await (async () => {
      const tasks = allowed.length ? await allRows(db.from('tasks').select(fields).in('artisan_id',allowed.map(a=>a.id)).order('end_date',{nullsFirst:false}).order('id')) : {data:[],error:null};
      const projectIds = [...new Set((tasks.data ?? []).map(t=>t.project_id))];
      return [tasks,projectIds.length ? await inBatches(projectIds,part=>allRows(db.from('projects').select('id,name,address,status').in('id',part).order('id'))) : {data:[],error:null}] as const;
    })();
  if (artisans.error || taskResult.error || projectResult.error) return <div className={styles.shell}>{header}
    <p role="alert" className="notice error"><Tr text={"Impossible de charger les tâches et chantiers. Réessayez."}/></p></div>;
  const projects: Project[] = (projectResult.data ?? []).filter(p=>p.status!=='closed'&&p.status!=='archived');
  const byProject = new Map(projects.map(p=>[p.id,p]));
  const tasks: Task[] = (taskResult.data ?? []).filter(t=>byProject.has(t.project_id));
  const project = projectsView && q.chantier ? byProject.get(q.chantier) : null;
  const date = todayParis();
  const isLate = (t:Task) => t.status!=='done' && Boolean(t.end_date && t.end_date<date);
  const row = (t:Task) => {
    const action = manager ? (t.status==='done'&&!t.validated_at?'validate':null) : t.status==='todo'?'doing':t.status==='doing'?'done':null;
    const owner = allowed.find(a=>a.id===t.artisan_id)?.name;
    return <details key={t.id} className={styles.row}>
      <summary><CatalogText text={t.title}/><span className={styles.meta}>{[translate(locale,isLate(t)?'En retard':statusLabel(t)),byProject.get(t.project_id)?.name,
        manager ? owner : null,t.end_date ? translate(locale,'Échéance')+' : '+t.end_date.split('-').reverse().join('/') : null].filter(Boolean).join(' · ')}</span></summary>
      {t.description && <p><CatalogText text={t.description}/></p>}
      <p><Link href={'/photos?task='+t.id}><Tr text={"Voir les photos"}/></Link></p>
      {!manager && t.status!=='done' && !t.validated_at && <TaskPhotoUpload workspaceId={t.workspace_id} taskId={t.id} userId={user.id}/>}
      {action && <form action={act}>
        <input type="hidden" name="id" value={t.id}/><input type="hidden" name="workspace" value={t.workspace_id}/>
        <input type="hidden" name="version" value={t.version}/><input type="hidden" name="action" value={action}/>
        {project && <input type="hidden" name="project" value={project.id}/>}
        <Submit className="rm-primary"><Tr text={action==='validate'?'Valider la tâche':action==='doing'?'Je commence':'Terminer'}/></Submit>
      </form>}
    </details>;
  };
  return <div className={styles.shell}>{header}
    {q.erreur && <p role="alert" className="notice error"><Tr text={"La tâche n’a pas été modifiée. Elle a peut-être déjà changé. Réessayez."}/></p>}
    {q.ok && <p role="status" className="notice"><Tr text={"Modification enregistrée."}/></p>}
    {!projectsView && <p><Link href="/a-faire"><Tr text={"Voir les tâches indépendantes"}/></Link></p>}
    {projectsView ? project
      ? <><ReceptionButton project={project.id} finished/><Group title={project.name} rows={tasks.filter(t=>t.project_id===project.id).map(row)} empty="Aucune tâche pour ce chantier."/></>
      : <Group title="Chantiers actifs" empty="Aucun chantier actif." rows={projects.map(p=><div key={p.id} className={styles.row}><Link href={path+'?section=chantiers&chantier='+p.id}>{p.name}</Link>
          {p.address && <span className={styles.meta}>{p.address}</span>}</div>)}/>
      : manager ? <>
        <Group title="En retard" rows={tasks.filter(isLate).map(row)} empty="Aucune tâche de chantier en retard."/>
        <Group title="À valider" rows={tasks.filter(t=>t.status==='done'&&!t.validated_at).map(row)} empty="Aucune tâche à valider."/>
        <Group title="Tâches ouvertes" rows={tasks.filter(t=>t.status!=='done'&&!isLate(t)).map(row)} empty="Aucune autre tâche ouverte."/>
      </> : <>
        <Group title="Aujourd’hui" rows={tasks.filter(t=>t.status!=='done'&&(t.start_date&&t.start_date<=date||t.end_date&&t.end_date<=date||t.status==='doing')).map(row)}
          empty="Aucune intervention prévue aujourd’hui."/>
        <Group title="Ensuite" rows={tasks.filter(t=>t.status==='todo'&&!(t.start_date&&t.start_date<=date||t.end_date&&t.end_date<=date)).map(row)}
          empty="Aucune autre intervention assignée."/>
        <Group title="Terminées" rows={tasks.filter(t=>t.status==='done').map(row)} empty="Aucune intervention terminée."/>
      </>}
  </div>;
}
