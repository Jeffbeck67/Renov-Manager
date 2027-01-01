'use client';
import {Tr,useTranslate} from '@/components/Language';
import Link from 'next/link';
import {useRef,useState,useEffect} from 'react';
import {blankPlan,blankRow,validVoicePlan,type VoicePlan,type VoiceRow,type VoiceMode,type Named} from '@/lib/voice-plan';
import {projectPresets} from '@/lib/project-presets';
import {labourPresets} from '@/lib/labour-presets';
import {supplyQuantity} from '@/lib/renov-calculations';
import Dictation from './dictation';
type Template=Named&{category:string;unit:string;version:number;minutes_per_unit:number};
type Material={template_id:string;name:string;unit:string;coefficient:number;round_up:boolean};
export default function Planner({onLock,user,workspace,projects,artisans,clients,templates,materials}:{onLock?:(v:boolean)=>void;user:string;workspace:string;projects:Named[];artisans:Named[];clients:Named[];templates:Template[];materials:Material[]}){
 const t=useTranslate();const [hint,setHint]=useState<'auto'|VoiceMode>('auto'),[description,setDescription]=useState(''),[plan,setPlan]=useState<VoicePlan>({...blankPlan,mode:projects.length?'existing':'new'}),[warnings,setWarnings]=useState<string[]>([]),[busy,setBusy]=useState(''),[listening,setListening]=useState(false),[error,setError]=useState(''),[confirmed,setConfirmed]=useState(false),[done,setDone]=useState<{count:number;project:string|null;mode:VoiceMode}|null>(null);
 const inFlight=useRef(false),request=useRef<{key:string;payload:string}|null>(null),preview=useRef<HTMLElement>(null);
 const storage='renov:pending:'+user+':'+workspace;
 const [online,setOnline]=useState(false),[retry,setRetry]=useState(false);
 useEffect(()=>{
  try{
   const pending=JSON.parse(sessionStorage.getItem(storage)||'null');
   if(!pending)return;
   const value=JSON.parse(pending.payload);
   if(Date.now()-pending.time<86400000&&validVoicePlan(value)&&typeof pending.key==='string'){
    request.current=pending;setPlan(value);setHint(value.mode);setRetry(true);
   }else sessionStorage.removeItem(storage);
  }catch{/* Storage is optional in private browsing. */}
 },[storage]);
 const clear=()=>{
  request.current=null;setRetry(false);
  try{sessionStorage.removeItem(storage);}catch{}
 };
 const locked=!!busy||listening;
 useEffect(()=>{onLock?.(locked);},[locked,onLock]);
 const change=(patch:Partial<VoicePlan>)=>{setPlan(old=>({...old,...patch}));setConfirmed(false);setDone(null);};
 const row=(i:number,patch:Partial<VoiceRow>)=>{setPlan(old=>({...old,rows:old.rows.map((r,j)=>i===j?{...r,...patch}:r)}));setConfirmed(false);setDone(null);};
 const draft=(patch:Partial<VoicePlan['draft']>)=>{setPlan(old=>({...old,draft:{...old.draft,...patch}}));setConfirmed(false);};
 const mode=(v:VoiceMode)=>{change({mode:v,project:v==='existing'?plan.project:'',rows:v===plan.mode?plan.rows:[]});};
 async function run(action:'generate'|'apply'){
 if(locked||inFlight.current||action==='apply'&&(!confirmed||!validVoicePlan(plan)))return;
 inFlight.current=true;setBusy(action);setError('');setDone(null);
 try{
 const payload=JSON.stringify(plan);if(action==='apply'&&request.current?.payload!==payload)request.current={key:crypto.randomUUID(),payload};
 if(action==='apply'){
  try{sessionStorage.setItem(storage,JSON.stringify({...request.current,time:Date.now()}));}catch{}
 }
 const response=await fetch('/api/renov-ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='generate'?{action,online,workspace,mode:hint,description,project:hint==='existing'?plan.project:''}:{action,workspace,confirmed:true,plan,request_id:request.current?.key})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Erreur');
 if(action==='generate'){setOnline(false);setPlan(data.plan);setWarnings(data.warnings||[]);setConfirmed(false);preview.current?.scrollIntoView({behavior:'smooth',block:'start'});}
 else {setDone(data);setConfirmed(false);setPlan({...blankPlan,mode:projects.length?'existing':'new'});setHint('auto');setDescription('');setWarnings([]);clear();}
 }catch(e){if(action==='apply'){setRetry(true);setConfirmed(false);}setError(e instanceof Error?e.message:'Erreur');}finally{setBusy('');inFlight.current=false;}
 }
 const options=(items:Named[])=>{
  const counts=new Map<string,number>();
  for(const item of items)counts.set(item.name,(counts.get(item.name)??0)+1);
  return items.map(x=><option key={x.id} value={x.id}>{x.name}{counts.get(x.name)!>1?' · '+x.id.slice(0,8):''}</option>);
 };
 return <div className="stack"><section className="rm-panel stack">
 <label><Tr text="Que voulez-vous faire ?"/><select value={hint} disabled={locked} onChange={e=>{const v=e.target.value as 'auto'|VoiceMode;setHint(v);if(v!=='auto')mode(v);}}><option value="auto"><Tr text="Détection automatique"/></option><option value="existing"><Tr text="Ajouter des tâches à un chantier existant"/></option><option value="new"><Tr text="Créer un nouveau chantier"/></option><option value="independent"><Tr text="Créer une tâche indépendante"/></option></select></label>
 <Dictation continuous disabled={!!busy} onListeningChange={setListening} onText={text=>{setDescription(old=>[old.trim(),text].filter(Boolean).join(' ').slice(0,6000));setConfirmed(false);}}/>
 <label><Tr text="Description des travaux"/><textarea value={description} rows={4} maxLength={6000} disabled={locked} onChange={e=>{setDescription(e.target.value);setConfirmed(false);}} placeholder={t('Dictez ou écrivez votre demande…')}/></label>
 <p className="muted"><Tr text="Préparation locale par défaut. Séparez les tâches par une ligne. Pour un nouveau chantier, commencez par son nom."/></p>
 <label className="check"><input type="checkbox" checked={online} disabled={locked} onChange={e=>setOnline(e.target.checked)}/><Tr text="Utiliser l’IA en ligne pour cette analyse"/></label>
 {online&&<p className="muted"><Tr text="Votre texte est transmis au fournisseur IA avec les noms utiles des catalogues sélectionnés. Évitez les coordonnées personnelles. Relisez la proposition avant de confirmer."/></p>}
 <button type="button" className="rm-primary" disabled={locked||description.trim().length<3} onClick={()=>run('generate')}><Tr text={busy==='generate'?'Analyse en cours…':'Analyser et préparer un brouillon'}/></button>
 </section>
 {retry&&<div className="notice" role="status"><Tr text="Enregistrement incertain. Vérifiez le chantier. Une nouvelle confirmation du même brouillon réutilise la demande précédente."/>
 <button type="button" disabled={locked} className="secondary" onClick={()=>{clear();setConfirmed(false);setPlan({...blankPlan,mode:projects.length?'existing':'new'});setHint('auto');setError('');}}><Tr text="Oublier cette demande"/></button></div>}
 {error&&<p role="alert" className="notice error"><Tr text={error}/></p>}
 {done&&<p role="status" className="notice">{done.count} <Tr text="tâche(s) enregistrée(s)."/> <Link href={done.project?'/?view=projects&project='+encodeURIComponent(done.project):'/a-faire'}><Tr text={done.project?'Voir le chantier':'Voir les tâches indépendantes'}/></Link></p>}
 <section ref={preview} className="rm-panel stack"><h2><Tr text="Proposition à vérifier"/></h2>{warnings.map((w,i)=><p key={i} className="notice"><Tr text={w}/></p>)}
 <fieldset disabled={locked} className="stack"><legend><Tr text="Type de demande"/></legend>
 <select aria-label={t('Type de demande')} value={plan.mode} onChange={e=>{const next=e.target.value as VoiceMode;setHint(next);mode(next);}}><option value="existing"><Tr text="Chantier existant"/></option><option value="new"><Tr text="Nouveau chantier"/></option><option value="independent"><Tr text="Tâche indépendante"/></option></select>
 {plan.mode==='existing'&&<label><Tr text="Chantier"/><select value={plan.project} onChange={e=>{setHint('existing');change({project:e.target.value});}}><option value=""><Tr text="Choisir un chantier"/></option>{options(projects)}</select></label>}
 {plan.mode==='new'&&<><label><Tr text="Nom du chantier"/><input value={plan.draft.name} maxLength={250} onChange={e=>draft({name:e.target.value})}/></label><label><Tr text="Adresse (facultative)"/><input value={plan.draft.address} maxLength={500} onChange={e=>draft({address:e.target.value})}/></label><label><Tr text="Description"/><textarea value={plan.draft.description} maxLength={2000} onChange={e=>draft({description:e.target.value})}/></label><label><Tr text="Client"/><select value={plan.draft.new_client_name?'new':plan.draft.client_id} onChange={e=>draft({client_id:e.target.value==='new'?'':e.target.value,new_client_name:e.target.value==='new'?' ':''})}><option value=""><Tr text="Sans client"/></option><option value="new"><Tr text="+ Nouveau client"/></option>{options(clients)}</select></label>{plan.draft.new_client_name!==''&&<label><Tr text="Nom du client"/><input maxLength={200} value={plan.draft.new_client_name} onChange={e=>draft({new_client_name:e.target.value||' '})}/></label>}<label><Tr text="Ajouter les tâches d’un modèle"/><select value="" onChange={e=>{const preset=projectPresets.find(p=>p.id===e.target.value);if(preset)change({rows:[...plan.rows,...preset.steps.map(s=>({...blankRow,title:s.title,notes:s.description}))].slice(0,50)});}}><option value=""><Tr text="Sélectionner"/></option>{projectPresets.map(p=><option key={p.id} value={p.id}><Tr text={p.name}/></option>)}</select></label></>}
 </fieldset>
 {plan.rows.map((r,i)=>{const tpl=templates.find(x=>x.id===r.template_id);return <fieldset key={i} className="stack" disabled={locked} style={{border:'1px solid #dbe2eb',padding:12,borderRadius:8}}><legend><Tr text="Tâche"/> {i+1}</legend><label><Tr text="Intitulé"/><input value={r.title} maxLength={plan.mode==='independent'?200:250} onChange={e=>row(i,{title:e.target.value})}/></label>
 <label><Tr text="Artisan"/><select value={r.artisan_id} onChange={e=>row(i,{artisan_id:e.target.value})}><option value=""><Tr text={plan.mode==='independent'?'Moi uniquement':'Non affectée'}/></option>{options(artisans)}</select></label>
 {plan.mode==='independent'?<><label><Tr text="Début prévu"/><input type="datetime-local" value={r.independent_start} onChange={e=>row(i,{independent_start:e.target.value})}/></label><label><Tr text="Fin prévue"/><input type="datetime-local" value={r.independent_end} onChange={e=>row(i,{independent_end:e.target.value})}/></label></>:<>
 <label><Tr text="Tâche type"/><select value={r.template_id??''} onChange={e=>{const item=templates.find(x=>x.id===e.target.value);row(i,{template_id:item?.id??null,version:item?.version??null,quantity:null,generate:false});}}><option value=""><Tr text="Tâche libre"/></option>{templates.map(x=><option key={x.id} value={x.id}><Tr text={x.name}/></option>)}</select></label>
 {tpl&&<><label><Tr text="Quantité"/> ({tpl.unit})<input type="number" min=".001" max="1000000" step=".001" value={r.quantity??''} onChange={e=>row(i,{quantity:e.target.value?Number(e.target.value):null,generate:false})}/></label>{r.quantity!==null&&<><p>{(r.quantity*Number(tpl.minutes_per_unit)/60).toFixed(2)} h</p><label className="check"><input type="checkbox" checked={r.generate} onChange={e=>row(i,{generate:e.target.checked})}/><Tr text="Générer le matériel"/></label>{r.generate&&materials.filter(x=>x.template_id===tpl.id).map((x,j)=><small key={j}>{x.name} : {supplyQuantity(r.quantity!,x.coefficient,x.round_up)} {x.unit}</small>)}</>}</>}
 <label><Tr text="Précisions"/><textarea value={r.notes} maxLength={1000} onChange={e=>row(i,{notes:e.target.value})}/></label>
 <label><Tr text="Priorité"/><select value={r.priority} onChange={e=>row(i,{priority:e.target.value})}>{[['low','Basse'],['normal','Normale'],['high','Haute'],['urgent','Urgente']].map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}</select></label>
 <label><Tr text="Début prévu"/><input type="date" value={r.start_date} onChange={e=>row(i,{start_date:e.target.value})}/></label><label><Tr text="Fin prévue"/><input type="date" value={r.end_date} onChange={e=>row(i,{end_date:e.target.value})}/></label>
 <label><Tr text="Durée de main-d’œuvre"/><select value={r.hours??''} onChange={e=>row(i,{hours:e.target.value?Number(e.target.value):null})}><option value=""><Tr text={tpl&&r.quantity!==null?'Durée standard calculée':'Non définie'}/></option>{labourPresets.map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}{r.hours!==null&&!labourPresets.some(([v])=>Number(v)===r.hours)&&<option value={r.hours}>{r.hours} h</option>}</select></label>
 </>}
 <button type="button" className="secondary" onClick={()=>change({rows:plan.rows.filter((_,j)=>j!==i)})}><Tr text="Retirer la tâche"/></button></fieldset>})}
 <button type="button" className="secondary" disabled={locked||plan.rows.length>=50} onClick={()=>change({rows:[...plan.rows,{...blankRow}]})}><Tr text="Ajouter au brouillon"/></button>
 <label className="check"><input type="checkbox" checked={confirmed} disabled={locked} onChange={e=>setConfirmed(e.target.checked)}/><Tr text="J’ai vérifié le brouillon et je confirme son enregistrement."/></label>
 <button type="button" className="rm-primary" disabled={locked||!confirmed||!validVoicePlan(plan)||(plan.mode==='new'&&plan.draft.new_client_name!==''&&!plan.draft.new_client_name.trim())} onClick={()=>run('apply')}><Tr text={busy==='apply'?'Enregistrement…':'Confirmer la création'}/></button>
 </section></div>;
}
