import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import PrintButton from '../devis/print-button';
const date=(v:string|null)=>v?v.slice(0,10).split('-').reverse().join('/'):'—';
const state:Record<string,string>={needed:'À commander',ordered:'Commandé',received:'Réceptionné',draft:'Brouillon',reserved:'Avec réserves',accepted:'Acceptée sans réserve',closed:'Clôturée'};
const cell={padding:'8px 6px',borderBottom:'1px solid #d5dbe2',verticalAlign:'top' as const};
export default async function Documents({searchParams}:{searchParams:Promise<{type?:string;project?:string;reception?:string;status?:string}>}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');
 const {data:membership,error:me}=await db.from('memberships').select('workspace_id').eq('user_id',user.id).eq('role','manager').eq('active',true).limit(1).maybeSingle();if(me||!membership)redirect('/interventions');
 const w=membership.workspace_id,q=await searchParams,pv=q.type==='reception';
 const [p,ws]=await Promise.all([db.from('projects').select('id,name,address,client_id').eq('workspace_id',w).order('name'),db.from('workspaces').select('name').eq('id',w).maybeSingle()]);
 if(p.error)return <p role="alert">Impossible de charger les chantiers.</p>;
 const projects=p.data??[];
 const reception=pv&&q.reception?await db.from('project_receptions').select('*').eq('workspace_id',w).eq('id',q.reception).maybeSingle():null;
 if(pv&&(!reception?.data||reception.error))return <section className="rm-panel"><h1>Réception inaccessible</h1><Link href="/gestion?tab=reception">Retour</Link></section>;
 const rec=reception?.data,project=projects.find(x=>x.id===(rec?.project_id||q.project));
 if((pv||q.project)&&!project)return <section className="rm-panel"><h1>Chantier inaccessible</h1><Link href="/">Retour</Link></section>;
 const back=pv?'/gestion?tab=reception&project='+project?.id:'/materiel'+(project?'?project='+project.id:'');
 const [materials,tasks,reservations,client]=await Promise.all([
 pv?Promise.resolve({data:[],error:null}):db.from('materials').select('id,project_id,task_id,name,quantity,unit,supplier,reference,needed_on,expected_on,received_quantity,status,notes').eq('workspace_id',w).order('supplier').order('name'),
 db.from('tasks').select('id,project_id,title,status,validated_at').eq('workspace_id',w),
 rec?db.from('reception_reservations').select('*').eq('workspace_id',w).eq('reception_id',rec.id).order('due_date'):Promise.resolve({data:[],error:null}),
 project?.client_id?db.from('clients').select('name,address').eq('workspace_id',w).eq('id',project.client_id).maybeSingle():Promise.resolve({data:null,error:null})
 ]);
 if(materials.error||tasks.error||reservations.error||client.error)return <p role="alert">Impossible de charger le document.</p>;
 const rows=(materials.data??[]).filter(x=>(!project||x.project_id===project.id)&&(!q.status||q.status==='all'||x.status===q.status));
 const projectTasks=(tasks.data??[]).filter(t=>t.project_id===project?.id);
 const reserves=reservations.data??[];
 return <div style={{maxWidth:1000,margin:'auto',padding:24,color:'#17283b'}}><style>{'@media print{.no-print,.rm-shell > footer{display:none!important} body{background:white!important;color:black!important} .rm-main{padding:0!important} @page{size:A4;margin:13mm} tr{break-inside:avoid} thead{display:table-header-group} h2,h3{break-after:avoid}}'}</style><div className="no-print between" style={{marginBottom:24}}><Link href={back}>Retour</Link><PrintButton/></div><p style={{fontWeight:700,color:'#526173',letterSpacing:1}}>RENOV MANAGER — {ws.data?.name||'CHANTIER'}</p><h1>{pv?'Procès-verbal de réception':'Liste des achats et fournitures'}</h1><p>Chantier : {project?.name||'Tous les chantiers'}</p>{project?.address&&<p>Adresse : {project.address}</p>}{client.data&&<p>Client : {client.data.name} — {client.data.address}</p>}<p>Document édité le {new Date().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'})}</p>
 {pv&&rec?<><h2>Réception du {date(rec.visit_date)}</h2><p>État enregistré : <strong>{state[rec.status]}</strong></p><p>Tâches terminées et validées : {projectTasks.filter(t=>t.status==='done'&&t.validated_at).length}/{projectTasks.length}</p><p style={{whiteSpace:'pre-wrap'}}>{rec.notes||'Aucune observation renseignée.'}</p><h2>Réserves ({reserves.filter(r=>!r.resolved_at).length} ouvertes)</h2>{!reserves.length?<p>Aucune réserve enregistrée.</p>:<table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>{['Réserve','Description','Échéance','État'].map(h=><th key={h} style={{...cell,textAlign:'left'}}>{h}</th>)}</tr></thead><tbody>{reserves.map(r=><tr key={r.id}><td style={cell}>{r.title}</td><td style={cell}>{r.description}</td><td style={cell}>{date(r.due_date)}</td><td style={cell}>{r.resolved_at?'Levée le '+date(r.resolved_at):'À lever'}</td></tr>)}</tbody></table>}<h2>Signatures</h2><p>Projet de procès-verbal à relire et compléter avant signature. Ce document ne constitue pas une signature électronique.</p><div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}}>{['Maître d’ouvrage','Entreprise'].map(x=><div key={x} style={{border:'1px solid #aeb8c4',height:100,padding:12}}>{x} — Date et signature</div>)}</div></>:<><p>{rows.length} ligne(s) — {q.status&&q.status!=='all'?state[q.status]||q.status:'Tous états'}</p><table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}><thead><tr>{['Fourniture / référence','Chantier / tâche','Qté','Reste','Fournisseur','Besoin','État'].map(h=><th key={h} style={{...cell,textAlign:'left'}}>{h}</th>)}</tr></thead><tbody>{rows.map(x=><tr key={x.id}><td style={cell}><strong>{x.name}</strong>{x.reference&&<div>{x.reference}</div>}{x.notes&&<div>{x.notes}</div>}</td><td style={cell}>{projects.find(p=>p.id===x.project_id)?.name}<div>{(tasks.data??[]).find(t=>t.id===x.task_id)?.title}</div></td><td style={cell}>{x.quantity} {x.unit}</td><td style={cell}>{Math.max(0,Number(x.quantity)-Number(x.received_quantity)).toLocaleString('fr-FR',{maximumFractionDigits:3})} {x.unit}</td><td style={cell}>{x.supplier||'—'}</td><td style={cell}>{date(x.needed_on)}</td><td style={cell}>{state[x.status]}</td></tr>)}</tbody></table>{!rows.length&&<p>Aucune fourniture dans cette sélection.</p>}<p>Liste interne de préparation des achats — ne vaut pas commande fournisseur.</p></>}
 </div>;
}
