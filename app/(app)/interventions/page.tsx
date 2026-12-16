import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
async function act(form:FormData){
 'use server';
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');
 const get=(k:string)=>String(form.get(k)||'').trim();
 const w=get('workspace'),id=get('id');
 let error;
 if(get('action')==='request'){
 const quantity=Number(get('quantity'));
 ({error}=await db.from('material_requests').insert({workspace_id:w,project_id:get('project'),task_id:id,author_id:user.id,name:get('name'),quantity,unit:get('unit'),notes:get('notes')||null}));
 }else if(get('action')==='photo'){
 const file=form.get('photo');
 if(!(file instanceof File)||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3000000||file.size===0)redirect('/interventions?erreur='+encodeURIComponent('Photo JPEG, PNG ou WebP de 3 Mo maximum.'));
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 ({error}=await db.storage.from('task-photos').upload(w+'/'+id+'/'+user.id+'/'+crypto.randomUUID()+'.'+ext,file,{contentType:file.type,upsert:false}));
 }else if(get('action')==='quality'){
  const index=Number(get('index'));
  if(get('checked')==='yes')({error}=await db.from('task_quality_checks').insert({workspace_id:w,task_id:id,check_index:index,checked_by:user.id}));
  else ({error}=await db.from('task_quality_checks').delete().eq('workspace_id',w).eq('task_id',id).eq('check_index',index));
 }else if(get('action')==='report'){
  const body=get('body');if(!body||body.length>4000)redirect('/interventions?erreur='+encodeURIComponent('Compte rendu obligatoire (4000 caractères maximum).'));
  ({error}=await db.from('task_reports').insert({workspace_id:w,task_id:id,author_id:user.id,body}));
 }else{
  ({error}=await db.rpc('artisan_advance_task',{p_workspace:w,p_task:id,p_version:Number(get('version')),p_status:get('status')}));
 }
 redirect('/interventions?'+new URLSearchParams({filter:get('filter'),...(error?{erreur:error.message}:{ok:'1'})}).toString());
}
const labels:Record<string,string>={todo:'À faire',doing:'En cours',done:'Terminée',low:'Basse',normal:'Normale',high:'Haute',urgent:'Urgente'};
export default async function Interventions({searchParams}:{searchParams:Promise<{erreur?:string;ok?:string;filter?:string}>}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');
 const q=await searchParams;
 await db.rpc('accept_artisan_invites');
 const [a,m]=await Promise.all([db.from('artisans').select('id,workspace_id,name').eq('user_id',user.id).eq('active',true),db.from('memberships').select('workspace_id,role').eq('user_id',user.id).eq('active',true)]);
 if(a.error||m.error)return <p role="alert">Impossible de charger votre espace.</p>;
 const members=m.data??[], assignments=(a.data??[]).filter(x=>members.some(y=>y.workspace_id===x.workspace_id));
 const manager=members.some(x=>x.role==='manager');
 if(!assignments.length)return <section className="rm-panel" style={{margin:20}}><h1>Espace artisan</h1><p>Votre compte n’est pas encore associé à un artisan actif.</p>{manager&&<Link href="/">Retour Manager</Link>}</section>;
 const ids=assignments.map(x=>x.id);
 const result=await db.from('tasks').select('*').in('artisan_id',ids).order('start_date',{ascending:true,nullsFirst:false});
 if(result.error)return <p role="alert">{result.error.message}</p>;
 const tasks=result.data??[];
 const projectIds=[...new Set(tasks.map(t=>t.project_id))];
 const [p,r,mat,quality,req]=await Promise.all([projectIds.length?db.from('projects').select('id,name,address,status').in('id',projectIds):Promise.resolve({data:[],error:null}),tasks.length?db.from('task_reports').select('*').in('task_id',tasks.map(t=>t.id)).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),projectIds.length?db.from('materials').select('id,project_id,task_id,name,quantity,unit,received_quantity,status,needed_on').in('project_id',projectIds):Promise.resolve({data:[],error:null}),tasks.length?db.from('task_quality_checks').select('task_id,check_index').in('task_id',tasks.map(t=>t.id)):Promise.resolve({data:[],error:null}),tasks.length?db.from('material_requests').select('*').in('task_id',tasks.map(t=>t.id)).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null})]);
 if(p.error||r.error||mat.error||quality.error||req.error)return <p role="alert">Impossible de charger les interventions.</p>;
 const projects=p.data??[],reports=r.data??[],materials=mat.data??[],checks=quality.data??[],requests=req.data??[];
 const live=tasks.filter(t=>projects.some(x=>x.id===t.project_id&&x.status!=='archived'&&x.status!=='closed'));
 const visible=q.filter==='done'?live.filter(t=>t.status==='done'):live.filter(t=>t.status!=='done');
 return <div style={{maxWidth:760,margin:'auto',padding:'20px 16px 40px'}}><header className="rm-panel" style={{background:'#17283b',color:'white'}}><div className="between"><strong>renov<span style={{color:'#e99a46'}}>manager</span></strong>{manager&&<Link href="/" style={{color:'white'}}>Espace Manager →</Link>}</div><h1 style={{marginTop:20,fontSize:26}}>Mes interventions</h1><p>Bonjour {assignments[0].name}</p></header>
 {q.erreur&&<p role="alert" className="notice error">{q.erreur}</p>}{q.ok&&<p role="status" className="notice">Modification enregistrée.</p>}
 <nav className="tabs"><Link aria-current={q.filter!=='done'?'page':undefined} href="/interventions">À faire / en cours ({live.filter(t=>t.status!=='done').length})</Link><Link aria-current={q.filter==='done'?'page':undefined} href="/interventions?filter=done">Terminées ({live.filter(t=>t.status==='done').length})</Link></nav>
 {!visible.length&&<section className="rm-panel"><h2>Aucune intervention</h2><p className="muted">Les tâches qui vous sont attribuées apparaîtront ici.</p></section>}
 {visible.map(t=>{const project=projects.find(x=>x.id===t.project_id);const tech=t.technical_snapshot as {tools?:string[];steps?:{text:string}[];checks?:string[]}|null;return <article key={t.id} className="rm-panel"><div className="between"><span className={'rm-pill '+t.status}>{labels[t.status]}</span><span className={'rm-priority '+t.priority}>Priorité : {labels[t.priority]}</span></div><h2 style={{fontSize:21,marginTop:12}}>{t.title}</h2><strong>{project?.name}</strong>{project?.address&&<p>{project.address} <a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(project.address)} target="_blank" rel="noreferrer">Itinéraire ↗</a></p>}<p className="muted">{t.start_date||'Début non planifié'} → {t.end_date||'Fin non planifiée'}</p>{t.description&&<p style={{whiteSpace:'pre-wrap'}}>{t.description}</p>}{t.validated_at&&<p className="notice">Validée par le Manager</p>}
 {t.status!=='done'&&!t.validated_at&&<form action={act}><input type="hidden" name="workspace" value={t.workspace_id}/><input type="hidden" name="id" value={t.id}/><input type="hidden" name="version" value={t.version}/><input type="hidden" name="status" value={t.status==='todo'?'doing':'done'}/><button className="rm-primary" style={{width:'100%',minHeight:48}}>{t.status==='todo'?'Démarrer la tâche':'Terminer la tâche'}</button></form>}
 {tech&&<><details style={{marginTop:18}}><summary>Procédure et outillage</summary><h3>Outillage</h3><ul>{(tech.tools||[]).map((tool,i)=><li key={i}>{tool}</li>)}</ul><h3>Étapes</h3><ol>{(tech.steps||[]).map((step,i)=><li key={i} style={{padding:'8px 0'}}>{step.text}</li>)}</ol></details><details style={{marginTop:18}} open><summary>Contrôle qualité ({checks.filter(c=>c.task_id===t.id).length}/{tech.checks?.length||0})</summary>{(tech.checks||[]).map((item,i)=>{const checked=checks.some(c=>c.task_id===t.id&&c.check_index===i);return <form action={act} key={i} className="between" style={{padding:'10px 0',borderBottom:'1px solid #e4e9ef'}}><input type="hidden" name="action" value="quality"/><input type="hidden" name="workspace" value={t.workspace_id}/><input type="hidden" name="id" value={t.id}/><input type="hidden" name="index" value={i}/><input type="hidden" name="filter" value={q.filter||''}/><input type="hidden" name="checked" value={checked?'no':'yes'}/><span>{checked?'✓ ':''}{item}</span>{!t.validated_at&&<button className="secondary" style={{minHeight:44}}>{checked?'Annuler':'Cocher'}</button>}</form>})}</details></>}<details style={{marginTop:18}}><summary>Matériel nécessaire ({materials.filter(x=>x.project_id===t.project_id&&(!x.task_id||x.task_id===t.id)).length})</summary>{materials.filter(x=>x.project_id===t.project_id&&(!x.task_id||x.task_id===t.id)).map(x=><div key={x.id} style={{padding:'9px 0',borderBottom:'1px solid #e4e9ef'}}><strong>{x.name}</strong><div>{x.received_quantity} / {x.quantity} {x.unit} reçus</div><small className="muted">{x.status==='received'?'Réceptionné':x.status==='ordered'?'Commandé':'À commander'}{x.needed_on?' · Besoin le '+x.needed_on.split('-').reverse().join('/'):''}</small></div>)}</details><details style={{marginTop:18}}><summary>Demandes de matériel ({requests.filter(x=>x.task_id===t.id).length})</summary>{requests.filter(x=>x.task_id===t.id).map(x=><p key={x.id}>{x.name} · {x.quantity} {x.unit} · {x.status==='approved'?'Acceptée':x.status==='rejected'?'Refusée':'En attente'}</p>)}{!t.validated_at&&<form action={act} className="stack"><input type="hidden" name="action" value="request"/><input type="hidden" name="workspace" value={t.workspace_id}/><input type="hidden" name="id" value={t.id}/><input type="hidden" name="project" value={t.project_id}/><label>Matériel manquant<input name="name" required maxLength={250}/></label><div className="grid"><label>Quantité<input name="quantity" type="number" min=".001" step=".001" required defaultValue="1"/></label><label>Unité<input name="unit" required defaultValue="pièce"/></label></div><label>Précisions<textarea name="notes"/></label><button className="secondary">Envoyer la demande</button></form>}</details><details style={{marginTop:18}}><summary>Photographies</summary><Link href={'/photos?task='+t.id}>Voir les photos de cette tâche →</Link>{!t.validated_at&&<form action={act} className="stack"><input type="hidden" name="action" value="photo"/><input type="hidden" name="workspace" value={t.workspace_id}/><input type="hidden" name="id" value={t.id}/><label>Photo (3 Mo maximum)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required/></label><button className="secondary">Ajouter la photo</button></form>}</details><details style={{marginTop:18}}><summary>Comptes rendus ({reports.filter(x=>x.task_id===t.id).length})</summary>{reports.filter(x=>x.task_id===t.id).map(x=><div key={x.id} style={{borderBottom:'1px solid #e4e9ef',padding:'8px 0'}}><small className="muted">{new Date(x.created_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})}</small><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{x.body}</p></div>)}<form action={act} className="stack"><input type="hidden" name="action" value="report"/><input type="hidden" name="workspace" value={t.workspace_id}/><input type="hidden" name="id" value={t.id}/><label>Compte rendu<textarea name="body" required maxLength={4000} placeholder="Travaux réalisés, difficultés rencontrées…"/></label><button className="secondary">Envoyer</button></form></details></article>})}</div>;
}
