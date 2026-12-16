import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

async function session() {
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user) redirect('/connexion');
 const {data,error}=await db.from('memberships').select('workspace_id').eq('user_id',user.id).eq('role','manager').eq('active',true).limit(1).maybeSingle();
 if(error) throw new Error(error.message);
 return {db,workspace:data?.workspace_id as string|undefined};
}
async function save(form:FormData) {
 'use server';
 const {db,workspace}=await session();
 if(!workspace) throw new Error('Accès refusé');
 const get=(k:string)=>String(form.get(k)??'').trim();
 const table=get('table');
 const name=get('name');
 let error;
 if(table==='clients'||table==='artisans') {
  if(!name) throw new Error('Nom obligatoire');
  ({error}=await db.from(table).insert({workspace_id:workspace,name,email:get('email')||null,phone:get('phone')||null}));
 } else if(table==='projects') {
  ({error}=await db.from(table).insert({workspace_id:workspace,name,client_id:get('client_id')||null,address:get('address')||null}));
 } else if(table==='tasks') {
  ({error}=await db.from(table).insert({workspace_id:workspace,title:name,project_id:get('project_id'),artisan_id:get('artisan_id')||null}));
 } else if(table==='status') {
  const result=await db.from('tasks').update({status:get('status'),validated_at:get('validate')==='yes'?new Date().toISOString():null}).eq('id',get('id')).eq('workspace_id',workspace).eq('version',Number(get('version'))).select('id').single();
  error=result.error;
 } else throw new Error('Action inconnue');
 if(error) redirect('/?erreur='+encodeURIComponent(error.message));
 revalidatePath('/');redirect('/');
}
export default async function Home({searchParams}:{searchParams:Promise<{erreur?:string}>}) {
 const {db,workspace}=await session();
 if(!workspace) return <p>Votre compte ne dispose pas encore d’un accès Manager.</p>;
 const [c,a,p,t]=await Promise.all([db.from('clients').select('*').eq('workspace_id',workspace),db.from('artisans').select('*').eq('workspace_id',workspace),db.from('projects').select('*').eq('workspace_id',workspace),db.from('tasks').select('*').eq('workspace_id',workspace)]);
 const error=c.error||a.error||p.error||t.error;
 if(error) return <p>Erreur de chargement : {error.message}</p>;
 const clients=c.data??[],artisans=a.data??[],projects=p.data??[],tasks=t.data??[];
 const q=await searchParams;
 return <><h1>Tableau de bord</h1>{q.erreur&&<p role="alert">{q.erreur}</p>}
 <section className="card"><strong>{projects.length} chantiers · {tasks.length} tâches · {tasks.filter(x=>x.status==='done').length} terminées</strong></section>
 {(['clients','artisans'] as const).map(table=><section className="card" key={table}><h2>{table==='clients'?'Clients':'Artisans'}</h2><form action={save} className="stack"><input type="hidden" name="table" value={table}/><input name="name" placeholder="Nom" required/><input name="email" type="email" placeholder="E-mail"/><input name="phone" placeholder="Téléphone"/><button>Ajouter</button></form><ul>{(table==='clients'?clients:artisans).map(x=><li key={x.id}>{x.name}</li>)}</ul></section>)}
 <section className="card"><h2>Chantiers</h2><form action={save} className="stack"><input type="hidden" name="table" value="projects"/><input name="name" placeholder="Nom du chantier" required/><input name="address" placeholder="Adresse"/><select name="client_id"><option value="">Sans client</option>{clients.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><button>Créer le chantier</button></form><ul>{projects.map(x=><li key={x.id}>{x.name} — {x.address}</li>)}</ul></section>
 <section className="card"><h2>Tâches</h2>{projects.length>0&&<form action={save} className="stack"><input type="hidden" name="table" value="tasks"/><input name="name" placeholder="Titre" required/><select name="project_id" required>{projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><select name="artisan_id"><option value="">Non affectée</option>{artisans.filter(x=>x.active).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><button>Créer la tâche</button></form>}
 {tasks.map(x=><form key={x.id} action={save} className="stack"><strong>{x.title} — {projects.find(p=>p.id===x.project_id)?.name}</strong><input type="hidden" name="table" value="status"/><input type="hidden" name="id" value={x.id}/><input type="hidden" name="version" value={x.version}/><select name="status" defaultValue={x.status}><option value="todo">À faire</option><option value="doing">Commencé</option><option value="done">Terminé</option></select><label><input type="checkbox" name="validate" value="yes" defaultChecked={!!x.validated_at}/> Validation Manager</label><button>Enregistrer</button></form>)}</section></>;
}
