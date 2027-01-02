import Link from 'next/link';
import {Tr} from '@/components/Language';
import ManagerNav from '@/components/ManagerNav';
import ReceptionButton from '@/components/ReceptionButton';
import {allRows} from '@/lib/paged';
import type {createClient} from '@/lib/supabase/server';

type Project={id:string;name:string;status:string};
export default async function Directory({db,workspace,projects}:{
 db:Awaited<ReturnType<typeof createClient>>;workspace:string;projects:Project[];
}){
 const [tasks,visits,signatures,reserves]=await Promise.all([
  allRows(db.from('tasks').select('project_id,status').eq('workspace_id',workspace).order('id')),
  allRows(db.from('project_receptions').select('id,project_id,status,visit_date').eq('workspace_id',workspace).order('visit_date',{ascending:false}).order('id')),
  allRows(db.from('reception_signed_records').select('reception_id,outcome,signed_at').eq('workspace_id',workspace).order('reception_id')),
  allRows(db.from('reception_reservations').select('project_id,resolved_at').eq('workspace_id',workspace).order('id')),
 ]);
 if(!tasks.data||!visits.data||!signatures.data||!reserves.data)return <p role="alert"><Tr text="Réception indisponible"/></p>;
 const signed=new Map(signatures.data.map(s=>[s.reception_id,s]));
 const open=new Set(reserves.data.filter(r=>!r.resolved_at).map(r=>r.project_id));
 const counts=new Map<string,{done:number;total:number}>();
 for(const t of tasks.data){
  const n=counts.get(t.project_id)??{done:0,total:0};
  n.total++;if(t.status==='done')n.done++;counts.set(t.project_id,n);
 }
 const recent=new Map<string,typeof visits.data[number]>();
 for(const v of visits.data){
  const previous=recent.get(v.project_id),a=signed.get(v.id),b=previous&&signed.get(previous.id);
  const draft=!a&&v.status==='draft',priorDraft=previous&&!b&&previous.status==='draft';
  if(!previous||draft&&!priorDraft||draft===priorDraft&&previous.visit_date===v.visit_date&&(a?.signed_at??'')>(b?.signed_at??''))recent.set(v.project_id,v);
 }
 const rows=projects.filter(p=>p.status!=='archived'||recent.has(p.id)).map(p=>{
  const n=counts.get(p.id),ready=!!n&&n.total===n.done;
  const current=recent.get(p.id),decision=current&&signed.get(current.id)?.outcome;
  const state=decision==='refused'?'Réception refusée':decision&&current?.status==='closed'?'Réceptionné et clôturé':
   decision==='reserved'?(open.has(p.id)?'Réceptionné avec réserves':'Réserves levées'):decision?'Réception sans réserve':
   ready?'Travaux terminés':p.status==='closed'?'Chantier clôturé':p.status==='archived'?'Archivé':'En préparation';
  return {p,n,ready,decision,state,current,rank:decision?2:ready?0:1};
 }).sort((a,b)=>a.rank-b.rank);
 return <div className="rm-workspace"><ManagerNav active="reception"/>
  <div className="rm-content">
   <header className="rm-heading"><div><h1><Tr text="Réception des travaux"/></h1>
    <p><Tr text="Les travaux terminés apparaissent en premier. Ouvrez la réception pour la relire et la signer."/></p></div></header>
   {!rows.length&&<p><Tr text="Aucun chantier."/></p>}
   <div className="pv-directory">{rows.map(({p,n,ready,decision,state,current})=>
    <section className="rm-panel" key={p.id}>
     <div><span className={'rm-pill '+(ready||decision?'done':'')}><Tr text={state}/></span>
      <h2>{p.name}</h2><small>{n?.done??0} / {n?.total??0} <Tr text="Tâches terminées"/></small></div>
     <div className="pv-links">
      <Link href={'/gestion?tab=reception&project='+p.id}><Tr text="Visites et réserves"/></Link>
      {current?<Link className={decision?'button secondary':'rm-primary'} href={'/reception-signature?id='+current.id}><Tr text={decision?'Voir la réception signée':'Ouvrir la réception'}/></Link>:
       <ReceptionButton project={p.id} finished={ready} label="Ouvrir la réception"/>}
     </div>
    </section>)}</div>
  </div>
 </div>;
}
