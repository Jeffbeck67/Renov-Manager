'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Tr,CatalogText,useLocale,useTranslate} from '@/components/Language';
import {operationalPlan,horizons,horizonPriority,type Horizon,type PlanningTask,type Dependency,type Material,type Priority} from '@/lib/operational-planning';
type Props={tasks:PlanningTask[];dependencies:Dependency[];materials:Material[];today:string;dependencyError:boolean;materialError:boolean;changePriority:(input:{id:string;version:number;priority:Priority})=>Promise<{error?:string;task?:{priority:string;version:number}}>};
const labels:Record<Horizon,string>={now:'À faire en priorité',next:'À faire prochainement',later:'À programmer'};
const short:Record<Horizon,string>={now:'Prioritaire',next:'Ensuite',later:'Plus tard'};
const priorities:Record<string,string>={urgent:'Urgente',high:'Haute',normal:'Normale',low:'Basse'};
export default function OperationalDashboard({tasks,dependencies,materials,today,dependencyError,materialError,changePriority}:Props){
 const router=useRouter(),tr=useTranslate(),locale=useLocale();
 const [view,setView]=useState<'list'|'project'>('list');
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const [busy,setBusy]=useState('');
 const [error,setError]=useState('');
 const [overrides,setOverrides]=useState<Record<string,{priority:string;version:number}>>({});
 const current=tasks.map(t=>overrides[t.id]&&overrides[t.id].version>=t.version?{...t,...overrides[t.id]}:t);
 const {rows,loads}=operationalPlan(current,dependencies,materials,today);
 const projects=Array.from(new Map(rows.map(t=>[t.projectId,t.projectName])).entries()).sort((a,b)=>a[1].localeCompare(b[1]));
 const fmt=(days:number)=>new Intl.NumberFormat(locale==='ar'?'ar':'fr-FR',{maximumFractionDigits:2}).format(days);
 const duration=(days:number|null)=>days===null?<Tr text="Sans estimation"/>:<>{fmt(days)} <Tr text="j"/></>;
 const href=(id:string)=>'/?view=tasks&filter=open&task='+encodeURIComponent(id);
 async function move(id:string,priority:Priority){
  const t=current.find(x=>x.id===id);
  if(!t||t.priority===priority||busy)return;
  setBusy(id);setError('');
  try{const result=await changePriority({id,version:t.version,priority});if(result.error||!result.task)throw Error(result.error||'Impossible de modifier la priorité.');setOverrides(o=>({...o,[id]:result.task!}));router.refresh();}
  catch(e){setError(e instanceof Error?e.message:'Impossible de modifier la priorité.');}
  finally{setBusy('');}
 }
 function card(t:typeof rows[number]){
  return <article className="rm-operation-card" data-task-id={t.id} data-horizon={t.horizon} key={t.id} draggable={!busy} onDragStart={e=>{e.dataTransfer.setData('text/plain',t.id);e.dataTransfer.effectAllowed='move';}}>
   <Link className="rm-operation-project" href={'/?view=projects&project='+t.projectId} dir="auto">{t.projectName}</Link>
   <Link className="rm-operation-title" href={href(t.id)}><CatalogText text={t.title}/></Link>
   <div className="rm-operation-meta"><span>{t.artisanName||<Tr text="Non affecté"/>}</span><span>{duration(t.days)}</span></div>
   {(t.blocked||t.missing.length>0||t.overdue||t.unlocks>0||t.status==='doing')&&<div className="rm-operation-flags">
    {t.blocked&&<span><Tr text="Dépendance non terminée"/></span>}{t.missing.length>0&&<span><Tr text="Matériel non réceptionné"/></span>}{t.overdue&&<span><Tr text="Échéance atteinte"/></span>}{t.unlocks>0&&<span><Tr text="Débloque des tâches"/> ({t.unlocks})</span>}{t.status==='doing'&&<span><Tr text="En cours"/></span>}
   </div>}
   <label className="rm-operation-select"><Tr text="Priorité"/><select aria-label={tr('Priorité')+' — '+t.title} value={t.priority in priorities?t.priority:'normal'} disabled={Boolean(busy)} onChange={e=>void move(t.id,e.target.value as Priority)}>{Object.entries(priorities).map(([value,label])=><option key={value} value={value}><Tr text={label}/></option>)}</select></label>
   {t.promoted&&<small className="muted"><Tr text="Priorité opérationnelle ajustée automatiquement"/></small>}
  </article>;
 }
 const drop=(h:Horizon)=>({onDragOver:(e:React.DragEvent)=>{e.preventDefault();e.dataTransfer.dropEffect='move';},onDrop:(e:React.DragEvent)=>{e.preventDefault();void move(e.dataTransfer.getData('text/plain'),horizonPriority[h]);}});
 const blocked=rows.filter(t=>t.blocked||t.missing.length>0);
 const general=materials.filter(m=>!m.task_id&&m.status!=='received'&&projects.some(([id])=>id===m.project_id));
 return <>
 <section className="rm-panel rm-operational" aria-labelledby="rm-operational-title">
  <div className="rm-panel-head"><h2 id="rm-operational-title"><Tr text="Priorités opérationnelles"/></h2><Link href="/?view=planning"><Tr text="Planning"/></Link></div>
  <p className="muted"><Tr text="Ordre de réalisation, sans dates obligatoires. Les échéances connues, les travaux en cours et les dépendances peuvent relever la priorité." /></p>
  <div className="rm-task-modes rm-operation-modes" role="group" aria-label={tr('Horizon de travail')}><button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')}><Tr text="Par priorité"/></button><button type="button" aria-pressed={view==='project'} onClick={()=>setView('project')}><Tr text="Par chantier"/></button></div>
  {error&&<p role="alert" className="notice error"><Tr text={error}/></p>}
  {busy&&<p role="status"><Tr text="Enregistrement…"/></p>}
  {dependencyError&&<p role="alert" className="notice error"><Tr text="Dépendances indisponibles : classement partiel."/></p>}
  {view==='list'?<div className="rm-operation-grid">{horizons.map(h=>{const list=rows.filter(t=>t.horizon===h);return <section key={h} className={'rm-operation-column '+h} {...drop(h)}>
   <h3><Tr text={labels[h]}/> <span className="rm-count">{list.length}</span></h3>
   {list.slice(0,expanded[h]?list.length:5).map(card)}
   {!list.length&&<p className="muted"><Tr text="Aucune tâche"/></p>}
   {list.length>5&&<button className="secondary rm-operation-more" type="button" onClick={()=>setExpanded(x=>({...x,[h]:!x[h]}))}><Tr text={expanded[h]?'Afficher moins':'Afficher toutes les tâches'}/> ({list.length})</button>}
  </section>})}</div>:<div className="rm-operation-matrix"><table><thead><tr><th><Tr text="Chantier"/></th>{horizons.map(h=><th className={h} key={h}><Tr text={short[h]}/></th>)}</tr></thead><tbody>{projects.map(([id,name])=><tr key={id}><th><Link href={'/?view=projects&project='+id}>{name}</Link></th>{horizons.map(h=><td key={h} className={h} {...drop(h)}>{rows.filter(t=>t.projectId===id&&t.horizon===h).map(t=><Link key={t.id} className="rm-operation-chip" href={href(t.id)} draggable={!busy} onDragStart={e=>{e.dataTransfer.setData('text/plain',t.id);e.dataTransfer.effectAllowed='move';}}><CatalogText text={t.title}/></Link>)}</td>)}</tr>)}</tbody></table>{!projects.length&&<p className="muted"><Tr text="Aucune tâche ouverte"/></p>}</div>}
  <p className="muted rm-operation-hint"><Tr text="Déplacez une tâche entre les colonnes ou modifiez sa priorité. Une urgence calculée peut rester prioritaire."/></p>
 </section>
 <section className="rm-panel"><div className="rm-panel-head"><h2><Tr text="Blocages et approvisionnement"/> <span className="rm-count">{blocked.length}</span></h2><Link href="/materiel"><Tr text="Matériel"/></Link></div>
  {materialError&&<p role="alert" className="notice error"><Tr text="Approvisionnement indisponible : vérification incomplète."/></p>}
  {blocked.map(t=><div className="rm-operation-block" key={t.id}><Link className="rm-operation-title" href={href(t.id)}><strong>{t.projectName}</strong> · <CatalogText text={t.title}/></Link>{t.blocked&&<p><Tr text="Dépendance non terminée"/> : {t.predecessors.filter(Boolean).map((x,i)=><span key={i}>{i>0?' · ':''}<CatalogText text={x}/></span>)}</p>}{t.missing.length>0&&<p><Link href={'/materiel?project='+t.projectId}><Tr text="Matériel non réceptionné"/></Link> : {t.missing.map(m=>m.name).join(' · ')}</p>}</div>)}
  {general.length>0&&<details><summary><Tr text="Matériel général à vérifier"/> ({general.length})</summary>{general.map(m=><p key={m.id}><Link href={'/materiel?project='+m.project_id}>{projects.find(([id])=>id===m.project_id)?.[1]} · {m.name}</Link></p>)}</details>}
  {!blocked.length&&!general.length&&!materialError&&!dependencyError&&<p className="muted"><Tr text="Aucun blocage enregistré"/></p>}
 </section>
 <section className="rm-panel"><div className="rm-panel-head"><h2><Tr text="Charge restante par artisan"/></h2></div><p className="muted"><Tr text="Charge estimée en journées de travail, et non en dates de livraison."/></p>
  {loads.map(a=><div className="rm-operation-load" key={a.id}><div><strong>{a.name||<Tr text="Non affecté"/>}</strong><small>{a.count} <Tr text="Tâches ouvertes"/>{a.unknown>0&&<> · {a.unknown} <Tr text="Sans estimation"/></>}</small></div><div className="rm-operation-load-bar"><span style={{width:(a.days/Math.max(1,...loads.map(x=>x.days))*100)+'%'}}/></div><strong>{a.days>0?duration(a.days):a.unknown>0?'—':duration(0)}</strong></div>)}
  {!loads.length&&<p className="muted"><Tr text="Aucune tâche ouverte"/></p>}
 </section></>;
}
