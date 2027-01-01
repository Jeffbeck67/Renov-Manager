import {managerMembership} from '@/lib/workspace';
import {allRows,collectPages,inBatches} from '@/lib/paged';
import {Tr} from '@/components/Language';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import TaskPhotoUpload from '@/components/TaskPhotoUpload';
import { createClient } from '@/lib/supabase/server';
import { TASK_PHOTO_BUCKET } from '@/lib/task-photo';

export default async function Photos({ searchParams }: { searchParams: Promise<{ task?: string; project?: string }> }) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/connexion');
  const q = await searchParams;

  if (!q.task) {
    const {data:manager,error:problem}=await managerMembership(db,user.id);
    if(problem) return <p role="alert"><Tr text="Galerie indisponible."/></p>;
    const projects = await allRows(db.from('projects').select('id,name').match(manager?{workspace_id:manager.workspace_id}:{}).order('name').order('id'));
    const selected = projects.data?.find(project => project.id === q.project);
    const tasks = selected ? await allRows(db.from('tasks').select('id,title').eq('project_id', selected.id).order('title').order('id')) : null;
    return <section className="rm-panel stack" style={{ maxWidth: 900, margin: '20px auto' }}>
      <h1><Tr text={"Photos de chantier"}/></h1><Link href="/"><Tr text={"Retour"}/></Link>
      {projects.error || tasks?.error ? <p role="alert"><Tr text={"Galerie indisponible."}/></p> : <>
        <form method="get" className="grid">
          <label><Tr text={"Chantier"}/><select name="project" defaultValue={selected?.id || ''} required>
            <option value=""><Tr text={"Choisir un chantier"}/></option>
            {(projects.data ?? []).map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select></label>
          <button><Tr text={"Afficher"}/></button>
        </form>
        {selected && <>
          <h2>{selected.name}</h2>
          {(tasks?.data ?? []).map(task => <p key={task.id}><Link href={'/photos?task=' + task.id}>{task.title} →</Link></p>)}
          {!tasks?.data?.length && <p><Tr text={"Aucune tâche."}/></p>}
        </>}
      </>}
    </section>;
  }

  const { data: task, error } = await db.from('tasks')
    .select('id,title,workspace_id,project_id,validated_at').eq('id', q.task).maybeSingle();
  if (error || !task) return <section className="rm-panel"><h1><Tr text={"Tâche inaccessible"}/></h1><Link href="/"><Tr text={"Retour"}/></Link></section>;

  const prefix = task.workspace_id + '/' + task.id;
  const bucket = db.storage.from(TASK_PHOTO_BUCKET);
  const [folders, project] = await Promise.all([
    collectPages((offset,limit)=>bucket.list(prefix,{offset,limit,sortBy:{column:'name',order:'asc'}})),
    db.from('projects').select('status').eq('id', task.project_id).maybeSingle(),
  ]);
  if (folders.error) return <section className="rm-panel"><p role="alert"><Tr text={"Impossible de charger cette galerie."}/></p><Link href="/"><Tr text={"Retour"}/></Link></section>;

  const groups = await Promise.all((folders.data ?? []).filter(folder => !folder.id).map(async folder => {
    const directory = prefix + '/' + folder.name;
    const listed = await collectPages((offset,limit)=>bucket.list(directory,{offset,limit,sortBy:{column:'name',order:'asc'}}));
    return { error: listed.error, items: (listed.data ?? []).filter(photo => photo.id).map(photo => ({
      path: directory + '/' + photo.name, authorId: folder.name, createdAt: photo.created_at,
    })) };
  }));
  const legacy = (folders.data??[]).filter(row=>row.id).map(row=>({
    path:prefix+'/'+row.name,authorId:'',createdAt:row.created_at
  }));
  const items = [...legacy,...groups.flatMap(group => group.items)]
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  const [urls, teammates] = await Promise.all([
    inBatches(items.map(photo=>photo.path),async part=>bucket.createSignedUrls(part,300)),
    items.some(photo => photo.authorId !== user.id) ? db.rpc('independent_task_teammates') : Promise.resolve({ data: [], error: null }),
  ]);
  const signedByPath = new Map((urls.data ?? []).map(item => [item.path, item.signedUrl]));
  const validStatus = project.data?.status === 'preparation' || project.data?.status === 'in_progress';
  const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' });
  return <div style={{ maxWidth: 1000, margin: 'auto', padding: 20 }}>
    <header className="rm-heading"><div><h1><Tr text={"Photos :"}/> {task.title}</h1><p><Tr text={"Galerie privée de la tâche"}/></p></div>
      <Link href="/"><Tr text={"Retour"}/></Link><Link href="/interventions"><Tr text={"Mes interventions"}/></Link>
    </header>
    {!task.validated_at && validStatus && <section className="rm-panel"><h2><Tr text={"Ajouter une photo"}/></h2>
      <TaskPhotoUpload workspaceId={task.workspace_id} taskId={task.id} userId={user.id} refreshGallery />
    </section>}
    {(groups.some(group => group.error) || urls.error) && <p role="alert"><Tr text={"Certaines photographies n’ont pas pu être chargées."}/></p>}
    <section className="rm-panel">
      {!items.length ? <p><Tr text={"Aucune photo."}/></p> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
        {items.map(item => {
          const signedUrl = signedByPath.get(item.path);
          if (!signedUrl) return null;
          const name = item.authorId === user.id ? 'Vous' : (teammates.data ?? []).find((member: {
            workspace_id: string; user_id: string; display_name: string;
          }) => member.workspace_id === task.workspace_id && member.user_id === item.authorId)?.display_name ?? 'Membre de l’équipe';
          return <figure key={item.path} style={{ margin: 0 }}>
            <a href={signedUrl} target="_blank" rel="noreferrer">
              <img src={signedUrl} alt="Photographie de chantier" loading="lazy"
                style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 8 }} />
            </a>
            <figcaption className="muted">{name}{item.createdAt && Number.isFinite(Date.parse(item.createdAt)) && <> · <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time></>}</figcaption>
          </figure>;
        })}
      </div>}
    </section>
  </div>;
}
