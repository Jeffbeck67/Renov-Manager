'use client';
import {useFormStatus} from 'react-dom';
type Props={action:(f:FormData)=>Promise<void>;id:string;version:number;status:string;validated:boolean;filter:string;project:string};
function StatusSelect({status,validated}:{status:string;validated:boolean}){
 const {pending}=useFormStatus();
 return <><label>Statut<select name="status" defaultValue={status} aria-busy={pending} disabled={pending} onChange={e=>{
  const select=e.currentTarget;
  if(select.value===status)return;
  if(validated&&select.value!=='done'&&!window.confirm('Réouvrir cette tâche annule sa validation par le Manager. Continuer ?')){select.value=status;return;}
  select.form?.requestSubmit();
 }}><option value="todo">À faire</option><option value="doing">En cours</option><option value="done">Terminée</option></select></label><small role="status" aria-live="polite">{pending?'Enregistrement…':'Enregistrement automatique'}</small><noscript><button type="submit" className="secondary">Enregistrer le statut</button></noscript></>;
}
export default function TaskStatusForm({action,id,version,status,validated,filter,project}:Props){
 return <form action={action} className="rm-task-form"><input type="hidden" name="table" value="status"/><input type="hidden" name="id" value={id}/><input type="hidden" name="version" value={version}/><input type="hidden" name="return_filter" value={filter}/><input type="hidden" name="return_project" value={project}/><StatusSelect status={status} validated={validated}/></form>;
}
