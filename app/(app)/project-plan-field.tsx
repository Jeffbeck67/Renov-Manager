'use client';
import {Tr} from '@/components/Language';
import { useState } from 'react';
import { projectPresets, projectPlanPayload, type PlanStep } from '@/lib/project-presets';

type Row = PlanStep & { selected: boolean; customTitle?: string };

export default function ProjectPlanField() {
 const [preset,setPreset]=useState(''), [rows,setRows]=useState<Row[]>([]);
 const change=(id:string)=>{
  setPreset(id);
  setRows((projectPresets.find(p=>p.id===id)?.steps??[]).map(row=>({...row,selected:true})));
 };
 const patch=(i:number,values:Partial<Row>)=>setRows(old=>old.map((row,j)=>i===j?{...row,...values}:row));
 const payload=projectPlanPayload(rows);
 return <>
  <label><Tr text="Type de chantier"/>
   <select value={preset} onChange={event=>change(event.target.value)}>
    <option value=""><Tr text={"Chantier personnalisé — sans tâches automatiques"}/></option>
    {projectPresets.map(p=><option key={p.id} value={p.id}><Tr text={p.name}/></option>)}
   </select>
  </label>
  <input type="hidden" name="project_plan" value={JSON.stringify(payload)}/>
  {preset && <fieldset className="stack" style={{border:'1px solid #d5dbe2',borderRadius:8,padding:12}}>
   <legend><Tr text="Tâches principales"/> ({payload.length})</legend>
   <p className="muted"><Tr text={"Décochez les tâches inutiles. Le détail reste dans la description de chaque tâche."}/></p>
   {rows.map((row,i)=><div key={row.title} style={{padding:'8px 0',borderBottom:'1px solid #e4e9ef'}}>
    <label className="check">
     <input type="checkbox" checked={row.selected} onChange={event=>patch(i,{selected:event.target.checked})}
      style={{width:18,minHeight:0,height:18,flexShrink:0}}/>
     <strong><Tr text={row.customTitle?.trim()||row.title}/></strong>
    </label>
    <p className="muted" style={{margin:'4px 0 0'}}><Tr text={row.description}/></p>
    {row.selected && <details>
     <summary><Tr text={"Renommer"}/></summary>
     <label><Tr text="Intitulé de la tâche"/>
      <input value={row.customTitle??row.title} maxLength={250} onChange={event=>patch(i,{customTitle:event.target.value})}/>
     </label>
    </details>}
   </div>)}
   <p className="muted"><Tr text={"Créées « À faire », sans dates, durées ni artisan imposés."}/></p>
  </fieldset>}
 </>;
}
