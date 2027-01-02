import Directory from './directory';
import ReservePhoto from './reserve-photo';
import ReceptionButton from '@/components/ReceptionButton';
import {receptionId,receptionOutcomes} from '@/lib/reception';
import {allRows} from '@/lib/paged';
import {managerMembership} from '@/lib/workspace';
import {parisDate} from '@/lib/paris-date';
import {Tr} from '@/components/Language';
import {Submit} from '@/components/Submit';
import ManagerNav from '@/components/ManagerNav';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
async function session(){const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/connexion');const {data,error}=await managerMembership(db,user.id);if(error||!data)redirect('/interventions');return {db,w:data.workspace_id};}
async function save(f:FormData){
 'use server';
 const {db,w}=await session(),g=(k:string)=>String(f.get(k)||'').trim();
 const project=g('project'),id=g('id'),version=Number(g('version')),action=g('action');
 const returnPV=g('returnPV');
 const back=new URLSearchParams({project,tab:g('tab')||'finance'});
 if(receptionId.test(returnPV))back.set('returnPV',returnPV);
 let error:string|undefined;
 let openAfter='';
 if(action==='reservation'||(action==='reception'&&id)){
  const receipt=action==='reservation'?g('reception'):id;
  const signed=await db.from('reception_signed_records').select('reception_id').eq('workspace_id',w).eq('reception_id',receipt).maybeSingle();
  if(signed.error||signed.data&&(action!=='reservation'||!id))redirect('/gestion?'+back.toString()+'&indisponible=1');
  if(signed.data){
   const result=await db.from('reception_reservations').update({resolved_at:g('resolved')==='yes'?new Date().toISOString():null})
    .eq('workspace_id',w).eq('project_id',project).eq('reception_id',receipt).eq('id',id).eq('version',version).select('id').single();
   redirect('/gestion?'+back.toString()+(result.error?'&indisponible=1':''));
  }
 }
 if(action==='finance'){
  const amount=Number(g('amount'));
  if(!id&&g('kind')==='quote')error='Créez les nouveaux devis dans le module Devis.';
  else if(!g('label')||!g('amount')||!Number.isFinite(amount)||amount<0)error='Montant ou libellé invalide.';
  else{const values={kind:g('kind'),label:g('label'),amount,entry_date:g('entry_date'),status:g('status'),reference:g('reference')||null,notes:g('notes')||null};
  const r=id?await db.from('project_finance').update(values).eq('workspace_id',w).eq('project_id',project).eq('id',id).eq('version',version).select('id').single():await db.from('project_finance').insert({...values,workspace_id:w,project_id:project});error=r.error?.message;}
 }else if(action==='reception'){
  const values={visit_date:g('visit_date'),status:g('status'),notes:g('notes')||null};
  const r=id?await db.from('project_receptions').update(values).eq('workspace_id',w).eq('project_id',project).eq('id',id).eq('version',version).select('id').single():await db.from('project_receptions').insert({...values,workspace_id:w,project_id:project}).select('id').single();error=r.error?.message;
  if(!id&&r.data)openAfter=r.data.id;
 }else if(action==='reservation'){
  const jpeg=g('photo_jpeg');
  if(jpeg&&(jpeg.length>96000||!/^\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(jpeg)))redirect('/gestion?'+back.toString()+'&indisponible=1');
  const values={photo_jpeg:jpeg||null,title:g('title'),description:g('description')||null,due_date:g('due_date')||null,resolved_at:g('resolved')==='yes'?new Date().toISOString():null};
  const r=id?await db.from('reception_reservations').update(values).eq('workspace_id',w).eq('project_id',project).eq('reception_id',g('reception')).eq('id',id).eq('version',version).select('id').single():await db.from('reception_reservations').insert({...values,workspace_id:w,project_id:project,reception_id:g('reception')});error=r.error?.message==='photo_limit'?'Six photos maximum par réception.':r.error?.message;
 }else error='Action inconnue.';
 if(!error&&openAfter)redirect('/reception-signature?id='+openAfter);
 if(!error&&receptionId.test(returnPV)&&returnPV===(action==='reservation'?g('reception'):id))redirect('/reception-signature?id='+returnPV);
 if(error){back.set('erreur',error);back.set('edit',id||'new');back.set('action',action);if(g('reception'))back.set('reception',g('reception'));}
 redirect('/gestion?'+back.toString());
}
const kinds:Record<string,string>={budget:'Budget prévisionnel',quote:'Devis client',expense:'Dépense',income:'Recette'};
const states:Record<string,string>={draft:'Brouillon',confirmed:'Confirmé',paid:'Payé',cancelled:'Annulé'};
const receptionStates:Record<string,string>={draft:'Brouillon',accepted:'Acceptée sans réserve',reserved:'Avec réserves',closed:'Clôturée'};
const money=(n:number)=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const fmt=(s:string)=>s?s.split('-').reverse().join('/'):'—';
export default async function Gestion({searchParams}:{searchParams:Promise<{project?:string;tab?:string;edit?:string;action?:string;reception?:string;erreur?:string;returnPV?:string;indisponible?:string}>}){
 const {db,w}=await session(),q=await searchParams;
 const tab=q.tab==='reception'?'reception':'finance';
 const p=await allRows(db.from('projects').select('id,name,status').eq('workspace_id',w).order('name').order('id'));
 if(p.error)return <p role="alert">{p.error.message}</p>;
 const projects=p.data??[],project=q.project?projects.find(x=>x.id===q.project):projects[0],pid=project?.id||'';
 if(tab==='reception'&&(!q.project||!project))return <Directory db={db} workspace={w} projects={projects}/>;
 const signed=tab==='reception'?await allRows(db.from('reception_signed_records').select('reception_id,outcome').eq('workspace_id',w).order('reception_id')):{data:[],error:null};
 if(signed.error)return <p role="alert"><Tr text="Réception indisponible"/></p>;
 const outcomes=new Map<string,keyof typeof receptionOutcomes>((signed.data??[]).map(s=>[s.reception_id,s.outcome]));
 const [f,r,v,t,d]=await Promise.all([allRows(db.from('project_finance').select('*').eq('workspace_id',w).eq('project_id',pid||'00000000-0000-0000-0000-000000000000').order('entry_date',{ascending:false}).order('id')),allRows(db.from('project_receptions').select('*').eq('workspace_id',w).eq('project_id',pid||'00000000-0000-0000-0000-000000000000').order('visit_date',{ascending:false}).order('id')),allRows(db.from('reception_reservations').select('*').eq('workspace_id',w).eq('project_id',pid||'00000000-0000-0000-0000-000000000000').order('id')),allRows(db.from('tasks').select('id,status,validated_at').eq('workspace_id',w).eq('project_id',pid||'00000000-0000-0000-0000-000000000000').order('id')),allRows(db.from('detailed_quotes').select('id,reference,title,status,total_ttc').eq('workspace_id',w).eq('project_id',pid||'00000000-0000-0000-0000-000000000000').order('id'))]);
 if(f.error||r.error||v.error||t.error||d.error)return <p role="alert">Impossible de charger la gestion du chantier.</p>;
 const finances=f.data??[],receptions=r.data??[],reservations=v.data??[],tasks=t.data??[];
 const sum=(kind:string,paid=false)=>finances.filter(x=>x.kind===kind&&(paid?x.status==='paid':x.status==='confirmed'||x.status==='paid')).reduce((n,x)=>n+Number(x.amount),0);
 const budget=sum('budget'),cost=sum('expense'),income=sum('income',true);const acceptedQuotes=(d.data??[]).filter(x=>x.status==='accepted');const acceptedTotal=acceptedQuotes.reduce((n,x)=>n+Number(x.total_ttc),0);
 const link=(extra:Record<string,string>={})=>'/gestion?'+new URLSearchParams({project:pid,tab,...extra}).toString();
 const editFinance=q.action==='finance'?finances.find(x=>x.id===q.edit):undefined;
 const editReception=q.action==='reception'?receptions.find(x=>x.id===q.edit):undefined;
 const editReserve=q.action==='reservation'?reservations.find(x=>x.id===q.edit):undefined;
 const parent=receptions.find(x=>x.id===(editReserve?.reception_id||q.reception));
 const today=parisDate();
 const fromPV=q.returnPV&&receptionId.test(q.returnPV)&&receptions.some(r=>r.id===q.returnPV)?q.returnPV:'';
 const hidden=<><input type="hidden" name="returnPV" value={fromPV}/><input type="hidden" name="project" value={pid}/><input type="hidden" name="tab" value={tab}/><input type="hidden" name="action" value={q.action||''}/><input type="hidden" name="id" value={editFinance?.id||editReception?.id||editReserve?.id||''}/><input type="hidden" name="version" value={editFinance?.version||editReception?.version||editReserve?.version||0}/></>;
 return <div className="rm-workspace"><ManagerNav active={tab}/><div className="rm-content"><header className="rm-heading"><div><p className="rm-eyebrow"><Tr text={"GESTION DE CHANTIER"}/></p><h1><Tr text={tab==='finance'?'Gestion financière':'Réception des travaux'}/></h1><p>Suivi interne du chantier, réservé aux Managers.</p></div>{project&&<Link className="rm-primary" href={link({edit:'new',action:tab})}><Tr text={tab==='finance'?'+ Nouvelle écriture':'+ Nouvelle réception'}/></Link>}</header>
 <section className="rm-panel"><form method="get" className="grid"><input type="hidden" name="tab" value={tab}/><label><Tr text={"Chantier"}/><select name="project" defaultValue={pid}>{projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><button><Tr text={"Afficher"}/></button></form><nav className="tabs"><Link href={link({tab:'finance'})}><Tr text={"Finances"}/></Link> · <Link href={link({tab:'reception'})}><Tr text={"Réception"}/></Link></nav></section>
 {q.indisponible&&<p role="alert" className="notice error"><Tr text="Réception indisponible"/></p>}
 {q.erreur&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}
 {!project?<section className="rm-panel">Créez un chantier pour commencer.</section>:tab==='finance'?<><div className="rm-kpis">{[['Budget confirmé',budget],['Dépenses engagées',cost],['Solde budget',budget-cost],['Recettes encaissées',income]].map(([label,n])=><div key={String(label)} className="rm-kpi"><span><Tr text={label}/></span><strong>{money(Number(n))}</strong></div>)}</div><section className="rm-panel stack"><h2>Devis acceptés — {money(acceptedTotal)} TTC</h2><p className="muted">Données issues directement des devis détaillés, sans ressaisie. Un devis accepté n’est pas une recette encaissée.</p>{acceptedQuotes.map(x=><p key={x.id}><Link href={'/devis?project='+pid+'&edit='+x.id}>{x.reference} — {x.title}</Link> · {money(x.total_ttc)}</p>)}<Link href={'/devis?project='+pid}>Gérer les devis →</Link></section><section className="rm-panel"><h2><Tr text={"Écritures financières"}/></h2><p className="muted">Montants en euros sur une même base fiscale. Les brouillons et écritures annulées ne sont pas inclus dans les totaux. Un devis est distinct d'une recette.</p><div className="rm-table-wrap"><table className="rm-table"><thead><tr><th><Tr text={"Date"}/></th><th><Tr text={"Type"}/></th><th><Tr text={"Libellé"}/></th><th><Tr text={"Montant"}/></th><th><Tr text={"État"}/></th></tr></thead><tbody>{finances.map(x=><tr key={x.id}><td>{fmt(x.entry_date)}</td><td><Tr text={kinds[x.kind]}/></td><td><Link href={link({edit:x.id,action:'finance'})}>{x.label} ✎</Link></td><td>{money(Number(x.amount))}</td><td><Tr text={states[x.status]}/></td></tr>)}</tbody></table></div>{!finances.length&&<p>Aucune écriture.</p>}</section></>:<><section className="rm-panel stack"><Link href="/gestion?tab=reception"><Tr text="Toutes les réceptions"/></Link><h2>{project.name}</h2><ReceptionButton project={pid} finished label="Ouvrir la réception"/><p>{tasks.filter(x=>x.status==='done'&&x.validated_at).length} / {tasks.length} tâches terminées et validées</p><p>{reservations.filter(x=>!x.resolved_at).length} réserve(s) ouverte(s)</p></section>{receptions.map(x=><section className="rm-panel" key={x.id}><div className="rm-panel-head"><h2>{outcomes.has(x.id)?<Link href={'/reception-signature?id='+x.id}><Tr text="Réception signée"/> · {fmt(x.visit_date)}</Link>:<Link href={link({edit:x.id,action:'reception'})}>Réception du {fmt(x.visit_date)} ✎</Link>}</h2><div><span className="rm-pill"><Tr text={x.status==='closed'?'Clôturée':outcomes.has(x.id)?receptionOutcomes[outcomes.get(x.id)!]:receptionStates[x.status]}/></span> <Link href={"/reception-signature?id="+x.id}><Tr text={"Ouvrir la réception"}/></Link></div></div><p style={{whiteSpace:'pre-wrap'}}>{x.notes}</p><h3><Tr text={"Réserves"}/></h3>{reservations.filter(y=>y.reception_id===x.id).map(y=><div key={y.id} className="between" style={{padding:'10px 0',borderBottom:'1px solid #dbe2eb'}}><div><Link href={link({edit:y.id,action:'reservation',reception:x.id})}>{y.title} ✎</Link><p>{y.description}</p>{y.photo_jpeg&&<img src={'data:image/jpeg;base64,'+y.photo_jpeg} alt="" width={110}/>}<small>Échéance : {fmt(y.due_date||'')}</small></div><span className={'rm-pill '+(y.resolved_at?'done':'todo')}><Tr text={y.resolved_at?'Levée':'À lever'}/></span></div>)}{!outcomes.has(x.id)&&['draft','reserved'].includes(x.status)&&<Link className="rm-primary" href={link({edit:'new',action:'reservation',reception:x.id})}><Tr text={"+ Ajouter une réserve"}/></Link>}</section>)}{!receptions.length&&<section className="rm-panel">Aucune réception enregistrée.</section>}</>}
 {q.edit&&project&&((q.action==='finance'&&(editFinance||q.edit==='new'))||(q.action==='reception'&&(editReception||q.edit==='new'))||(q.action==='reservation'&&parent&&(editReserve||q.edit==='new')))&&<div className="rm-modal-backdrop"><section className="rm-modal" role="dialog" aria-modal="true" aria-label="Modifier l'enregistrement"><div className="rm-panel-head"><h2><Tr text={q.action==='finance'?'Écriture financière':q.action==='reception'?'Réception':'Réserve'}/></h2><Link className="rm-close" href={fromPV?"/reception-signature?id="+fromPV:link()}>×</Link></div>{q.erreur&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}<form action={save} className="stack">{hidden}{q.action==='finance'?<><label><Tr text={"Type"}/><select name="kind" defaultValue={editFinance?.kind||'expense'}>{Object.entries(kinds).filter(([v])=>v!=='quote'||editFinance?.kind==='quote').map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}</select></label><label><Tr text={"Libellé"}/><input required name="label" defaultValue={editFinance?.label||''}/></label><label><Tr text={"Montant (€)"}/><input type="number" step=".01" min="0" name="amount" required defaultValue={editFinance?.amount??''}/></label><label><Tr text={"Date"}/><input type="date" name="entry_date" required defaultValue={editFinance?.entry_date||today}/></label><label><Tr text={"État"}/><select name="status" defaultValue={editFinance?.status||'draft'}>{Object.entries(states).map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}</select></label><label><Tr text={"Référence"}/><input name="reference" defaultValue={editFinance?.reference||''}/></label><label><Tr text={"Notes"}/><textarea name="notes" defaultValue={editFinance?.notes||''}/></label></>:q.action==='reception'?<><label><Tr text={"Date de visite"}/><input type="date" name="visit_date" required defaultValue={editReception?.visit_date||today}/></label><label><Tr text={"État"}/><select name="status" defaultValue={editReception?.status||'draft'}>{Object.entries(receptionStates).map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}</select></label><label><Tr text={"Observations"}/><textarea name="notes" defaultValue={editReception?.notes||''}/></label><p className="muted">La clôture de la réception exige la validation de toutes les tâches et la levée des réserves. Elle ne modifie pas automatiquement le statut du chantier.</p></>:<><input type="hidden" name="reception" value={parent?.id||''}/>{outcomes.has(parent?.id)?<h3>{editReserve?.title}</h3>:<><label><Tr text={"Intitulé"}/><input name="title" required defaultValue={editReserve?.title||''}/></label><label><Tr text={"Description"}/><textarea name="description" defaultValue={editReserve?.description||''}/></label><label><Tr text={"Échéance"}/><input type="date" name="due_date" defaultValue={editReserve?.due_date||''}/></label><ReservePhoto initial={editReserve?.photo_jpeg}/></>}<label className="check"><input type="checkbox" name="resolved" value="yes" defaultChecked={!!editReserve?.resolved_at} style={{width:18,minHeight:0,height:18}}/><Tr text={"Réserve levée"}/></label></>}<Submit className="rm-primary"><Tr text={"OK"}/></Submit></form></section></div>}
 </div></div>;
}
