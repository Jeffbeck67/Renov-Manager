import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
export default async function Photos({searchParams}:{searchParams:Promise<{task?:string}>}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');
 const q=await searchParams;
 if(!q.task)return <section className="rm-panel"><h1>Photos de chantier</h1><p>Sélectionnez une tâche.</p><Link href="/">Retour</Link></section>;
 const {data:t,error}=await db.from('tasks').select('id,title,workspace_id').eq('id',q.task).maybeSingle();
 if(error||!t)return <section className="rm-panel"><h1>Tâche inaccessible</h1><Link href="/">Retour</Link></section>;
 const prefix=t.workspace_id+'/'+t.id;
 const bucket=db.storage.from('task-photos');
 const folders=await bucket.list(prefix,{limit:100});
 if(folders.error)return <section className="rm-panel"><p role="alert">{folders.error.message}</p><Link href="/">Retour</Link></section>;
 const groups=await Promise.all((folders.data??[]).filter(f=>!f.id).map(async f=>{const folder=prefix+'/'+f.name;const r=await bucket.list(folder,{limit:100,sortBy:{column:'created_at',order:'desc'}});return {error:r.error,paths:(r.data??[]).filter(x=>x.id).map(x=>folder+'/'+x.name)};}));
 const paths=groups.flatMap(g=>g.paths);
 const urls=paths.length?await bucket.createSignedUrls(paths,300):{data:[],error:null};
 return <div style={{maxWidth:1000,margin:'auto',padding:20}}><header className="rm-heading"><div><h1>Photos — {t.title}</h1><p>Galerie privée de la tâche</p></div><Link href="/">Retour</Link><Link href="/interventions">Mes interventions</Link></header>{(groups.some(g=>g.error)||urls.error)&&<p role="alert">Certaines photographies n’ont pas pu être chargées.</p>}<section className="rm-panel">{!paths.length?<p>Aucune photo.</p>:<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12}}>{(urls.data??[]).filter(x=>x.signedUrl).map(x=><a key={x.path} href={x.signedUrl} target="_blank" rel="noreferrer"><img src={x.signedUrl} alt="Photographie de chantier" loading="lazy" style={{width:'100%',height:220,objectFit:'cover',borderRadius:8}}/></a>)}</div>}</section></div>;
}
