'use client';
import {Tr} from '@/components/Language';
import Link from 'next/link';
import {useTranslate} from '@/components/Language';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Submit} from '@/components/Submit';
import {reopenWarning,requiresReopenConfirmation,taskLabels,taskStatuses,type TaskStatus} from '@/lib/task-rules';

type Snapshot = { status: TaskStatus; version:number; validated_at:string|null };
type Card = Snapshot & {id:string; title:string; projectId:string; projectName:string; body:ReactNode};
type Change = { id:string; status:TaskStatus; version:number; confirmed:boolean };
type Result = { error?:string; task?:Snapshot };
type Override = { task:Snapshot; pending:boolean };
type Props = {cards:Card[];filter:string;project:string;empty:ReactNode;changeStatus:(change:Change)=>Promise<Result>;validate:(data:FormData)=>Promise<void>};
export function TaskBoard({cards,filter,project,empty,changeStatus,validate}: Props) {
 const router = useRouter();
 const tr=useTranslate();
 const [overrides,setOverrides] = useState<Record<string,Override>>({});
 const [error,setError] = useState('');
 const [mode,setMode]=useState<'status'|'project'>('status');
 const [selectedProject,setSelectedProject]=useState('');
 useEffect(()=>{if(!project){try{if(window.localStorage.getItem('rm-task-board-mode')==='project')setMode('project');}catch{}}},[project]);
 function chooseMode(next:'status'|'project'){setMode(next);try{window.localStorage.setItem('rm-task-board-mode',next);}catch{}}
 const projectOptions=Array.from(new Map(cards.map(card=>[card.projectId,card.projectName])).entries()).sort((a,b)=>a[1].localeCompare(b[1]));
 const requests = useRef(new Set<string>());
 const columns = filter==='open' ? taskStatuses.filter(status=>status!=='done') :
   filter==='pending' ? taskStatuses.filter(status=>status==='done') : taskStatuses;
 const visible = cards.map(card => {
  const local = overrides[card.id];
  if (!local || card.version > local.task.version) return {...card,pending:false};
  return {...card,...local.task,pending:local.pending};
 }).filter(card=>columns.includes(card.status) && (filter!=='pending' || !card.validated_at) && (!selectedProject || card.projectId===selectedProject));
 const heading = filter==='open'?'Tâches ouvertes':filter==='pending'?'Tâches à valider':filter==='mine'?'Mes tâches':'Tâches';

 async function change(card:Card, status:TaskStatus) {
  if (status===card.status || requests.current.has(card.id)) return;
  const reopening = requiresReopenConfirmation(Boolean(card.validated_at),status);
  if (reopening && !window.confirm(tr(reopenWarning))) return;
  requests.current.add(card.id);
  setError('');
  const previous = overrides[card.id];
  const next = {status,version:card.version,validated_at:reopening?null:card.validated_at};
  setOverrides(old=>({...old,[card.id]:{task:next,pending:true}}));
  try {
   const result = await changeStatus({id:card.id,status,version:card.version,confirmed:reopening});
   if (!result.task || result.error) throw new Error(result.error||'Impossible d’enregistrer le statut.');
   setOverrides(old=>({...old,[card.id]:{task:result.task!,pending:false}}));
   router.refresh();
  } catch (problem) {
   setOverrides(old=>{
    const updated={...old};
    if(previous)updated[card.id]=previous; else delete updated[card.id];
    return updated;
   });
   setError((problem instanceof Error ? problem.message : 'Impossible d’enregistrer le statut.') + ' Le déplacement n’a pas été enregistré.');
  } finally { requests.current.delete(card.id); }
 }

 function renderCard(card:(typeof visible)[number]) {
 return <article className="rm-task" key={card.id}>
      <Link className="rm-task-project" href={'/?view=projects&project='+card.projectId} dir="auto">{card.projectName||<Tr text="Chantier"/>}</Link>
      {card.body}
      {card.validated_at&&<span className="rm-pill done"><Tr text={"✓ Validée"}/></span>}
      <div className="rm-task-form"><label><Tr text={"Statut"}/><select aria-label={tr('Statut')+' — '+tr(card.title)} value={card.status} aria-busy={card.pending} disabled={card.pending}
        onChange={event=>void change(card,event.currentTarget.value as TaskStatus)}>
       {taskStatuses.map(s=><option key={s} value={s}><Tr text={taskLabels[s]}/></option>)}
      </select></label><small><Tr text={card.pending?'Enregistrement…':'Enregistrement automatique'}/></small></div>
      {card.status==='done'&&!card.validated_at&&!card.pending&&<form action={validate} className="rm-task-form">
       <p className="muted"><Tr text={"Terminée, en attente de validation du Manager."}/></p>
       <input type="hidden" name="return_filter" value={filter}/><input type="hidden" name="return_project" value={project}/>
       <input type="hidden" name="table" value="validate_task"/><input type="hidden" name="id" value={card.id}/>
       <input type="hidden" name="version" value={card.version}/><Submit className="rm-primary"><Tr text={"Valider les travaux"}/></Submit>
      </form>}
     </article>;
 }
 return <section className="rm-panel">
   <div className="rm-panel-head"><h2><Tr text={heading}/> <span className="rm-count">{visible.length}</span></h2>
    {!project&&filter&&<Link href="/?view=tasks"><Tr text={"Toutes les tâches →"}/></Link>}</div>
   {!project&&<div className="rm-task-toolbar">
    <div className="rm-task-modes" role="group" aria-label={tr('Affichage des tâches')}>
     <button type="button" aria-pressed={mode==='status'} onClick={()=>chooseMode('status')}><Tr text="Par statut"/></button>
     <button type="button" aria-pressed={mode==='project'} onClick={()=>chooseMode('project')}><Tr text="Par chantier"/></button>
    </div>
    <label><Tr text="Chantier"/><select value={selectedProject} onChange={e=>setSelectedProject(e.target.value)}><option value=""><Tr text="Tous les chantiers"/></option>{projectOptions.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
   </div>}
   {error&&<p role="alert" className="notice error"><Tr text={error}/></p>}
   {Object.values(overrides).some(x=>x.pending)&&<p role="status" className="muted"><Tr text={"Enregistrement du statut…"}/></p>}
   {visible.length?(!project&&mode==='project'?<div className="rm-task-groups">
    {projectOptions.filter(([id])=>visible.some(card=>card.projectId===id)).map(([id,name])=><section className="rm-task-group" key={id}>
     <h3><Link href={'/?view=projects&project='+id} dir="auto">{name||<Tr text="Chantier"/>}</Link> <span className="rm-count">{visible.filter(card=>card.projectId===id).length}</span></h3>
     <div className={'rm-kanban rm-kanban-'+columns.length}>{columns.map(status=><div className="rm-column" key={status}>
      <h3><span className={'rm-dot '+status}/><Tr text={taskLabels[status]}/><span className="rm-count">{visible.filter(card=>card.projectId===id&&card.status===status).length}</span></h3>
      {visible.filter(card=>card.projectId===id&&card.status===status).map(renderCard)}
     </div>)}</div>
    </section>)}
   </div>:<div className={'rm-kanban rm-kanban-'+columns.length}>
    {columns.map(status=><div className="rm-column" key={status}>
     <h3><span className={'rm-dot '+status}/><Tr text={taskLabels[status]}/><span className="rm-count">{visible.filter(x=>x.status===status).length}</span></h3>
     {visible.filter(x=>x.status===status).map(renderCard)}
    </div>)}
   </div>):empty}
 </section>;
}
export function EditTaskStatus({status,validated}:{status:TaskStatus;validated:boolean}) {
 const [next,setNext]=useState(status);
 const reopening=requiresReopenConfirmation(validated,next);
 return <><label><Tr text={"Statut"}/><select name="status" value={next} onChange={e=>setNext(e.target.value as TaskStatus)}>
  {taskStatuses.map(s=><option key={s} value={s}><Tr text={taskLabels[s]}/></option>)}
 </select></label>{reopening&&<label className="check"><input type="checkbox" name="confirm_reopen" value="yes" required style={{width:18,height:18,minHeight:0}}/><Tr text={"Je confirme la réouverture et l’annulation de la validation du Manager."}/></label>}</>;
}
