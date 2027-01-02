import {allRows} from '@/lib/paged';
import {managerMembership} from '@/lib/workspace';
import {parisDate} from '@/lib/paris-date';
import {isList} from '@/lib/checklists';
import MaterialChecklists from '@/app/(app)/checklists/material-checklists';
import {Tr,CatalogText} from '@/components/Language';
import OperationalDashboard from './operational-dashboard';
import type {Priority} from '@/lib/operational-planning';
import { wantsSimpleMode } from '@/lib/view-mode';
import ProjectPlanField from './project-plan-field';
import ProjectClientField from './project-client-field';
import {TaskBoard, EditTaskStatus} from './task-board';
import {TaskValidationError, managerTaskTransition, operationalTasks, readProjectPlan, taskConflict, taskLabels, taskStatuses, taskDates, taskFields, typedTaskFields} from '@/lib/task-rules';
import ReceptionButton from '@/components/ReceptionButton';
import ManagerNav from '@/components/ManagerNav';
import {workDays} from '@/lib/renov-calculations';
import {SITE_URL} from '@/lib/supabase/env';
import {Submit} from '@/components/Submit';
import InvitationShare from './invitation-share';
import ArtisanCreationForm from './artisan-creation-form';
import {parseArtisanCreation} from '@/lib/artisan-creation';
import Link from 'next/link';
import AddressField from './address-field';
import TemplateFields from './template-fields';
import LabourDuration from './labour-duration';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { cache } from 'react';

const session = cache(async function session() {
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user) redirect('/connexion');
 await db.rpc('accept_artisan_invites');
 const {data,error}=await managerMembership(db,user.id);
 if(error) throw new Error(error.message);
 return {db,user,workspace:data?.workspace_id as string|undefined};
});
async function save(form:FormData) {
 'use server';
 const {db,workspace}=await session();
 if(!workspace) throw new Error('Accès refusé');
 const get=(k:string)=>String(form.get(k)??'').trim();
 const table=get('table');
 const name=get('name');
 let error;
 try {
 if(table==='clients') {
  if(!name) throw new Error('Nom obligatoire');
  ({error}=await db.from(table).insert({workspace_id:workspace,name,email:get('email')||null,phone:get('phone')||null}));
 } else if(table==='create_artisan') {
  const creation=parseArtisanCreation(form);
  if(creation.kind==='invalid')redirect('/?'+new URLSearchParams({view:'artisans',new:'1',erreur:creation.error}));
  const {profile}=creation;
  if(creation.kind==='invite'){
   const result=await db.rpc('create_invited_collaborator',{p_workspace:workspace,p_name:profile.name,p_email:profile.email,p_phone:profile.phone,p_role:creation.role});
   if(result.error)redirect('/?'+new URLSearchParams({view:'artisans',new:'1',erreur:result.error.message}));
   redirect('/?'+new URLSearchParams({view:'artisans',person:String(result.data),ok:'Fiche créée. Le lien d’invitation est prêt à être partagé.'}));
  }
  const result=await db.from('artisans').insert({workspace_id:workspace,...profile}).select('id').single();
  if(result.error)redirect('/?'+new URLSearchParams({view:'artisans',new:'1',erreur:result.error.message}));
  redirect('/?'+new URLSearchParams({view:'artisans',person:result.data.id,ok:'Fiche artisan créée sans compte.'}));
 } else if(table==='invite_artisan') {
  ({error}=await db.rpc('prepare_artisan_invite',{p_workspace:workspace,p_artisan:get('id'),p_role:get('invite_role')}));
 } else if(table==='cancel_invite') {
  ({error}=await db.rpc('cancel_artisan_invite',{p_workspace:workspace,p_artisan:get('id')}));
 } else if(table==='edit_artisan') {
  ({error}=await db.rpc('edit_artisan',{p_workspace:workspace,p_artisan:get('id'),p_name:name,p_email:get('email')||null,p_phone:get('phone')||null,p_active:get('active')==='yes',p_manager:get('manager')==='yes'}));
 } else if(table==='projects'||table==='edit_project') {
  const fresh=get('client_id')==='new';
  if(fresh&&!get('new_client_name')) error={message:'Nom du nouveau client obligatoire.'};
  else {
   const args={p_workspace:workspace,p_name:name,p_address:get('address')||null,p_description:get('description')||null,p_client:fresh?null:get('client_id')||null,p_new_client_name:fresh?get('new_client_name'):null,p_new_client_email:fresh?get('new_client_email')||null:null,p_new_client_phone:fresh?get('new_client_phone')||null:null};
   const result=table==='projects'?await db.rpc('create_project_plan',{...args,p_tasks:readProjectPlan(get('project_plan'))}):await db.rpc('save_project_with_client',{...args,p_project:get('id'),p_status:get('status')||'preparation'});
   error=result.error;
   if(!error)redirect('/?'+new URLSearchParams({view:'projects',project:String(result.data),ok:table==='projects'?'Chantier créé.':'Chantier enregistré.'}));
  }
 } else if(table==='tasks') {
  const fields=taskFields(get);
  if(get('template_id')){
   ({error}=await db.rpc('create_typed_task_v2',{p_workspace:workspace,p_template:get('template_id'),...typedTaskFields(get),p_project:get('project_id'),p_artisan:fields.artisan_id,p_title:fields.title,p_description:fields.description,p_priority:fields.priority,p_start:fields.start_date,p_end:fields.end_date,p_generate:get('generate_materials')==='yes',p_hours:fields.estimated_minutes===null?null:fields.estimated_minutes/60,p_crew:fields.crew_size,p_wait:fields.wait_hours}));
  }else{
   ({error}=await db.from('tasks').insert({workspace_id:workspace,project_id:get('project_id'),...fields}));
  }
 } else if(table==='edit_task') {
  const fields=taskFields(get);
  const current=await db.from('tasks').select('status,version,validated_at').eq('id',get('id')).eq('workspace_id',workspace).maybeSingle();
  if(current.error) error=current.error;
  else if(!current.data) error={message:taskConflict};
  else {
   const transition=managerTaskTransition(current.data,get('status'),Number(get('version')),get('confirm_reopen')==='yes');
   const result=await db.from('tasks').update({...fields,...transition}).eq('id',get('id')).eq('workspace_id',workspace).eq('version',current.data.version).select('id').maybeSingle();
   error=result.error||(!result.data?{message:taskConflict}:null);
  }
 } else if(table==='planning_save') {
  const dates=taskDates(get);
  ({error}=await db.rpc('save_task_planning',{p_workspace:workspace,p_task:get('id'),p_version:Number(get('version')),p_start:dates.start_date,p_end:dates.end_date,p_predecessors:form.getAll('predecessors').map(String)}));
 } else if(table==='planning_dates') {
  const result=await db.from('tasks').update(taskDates(get)).eq('id',get('id')).eq('workspace_id',workspace).eq('version',Number(get('version'))).select('id').maybeSingle();
  error=result.error||(!result.data?{message:taskConflict}:null);
 } else if(table==='dependency_add') {
  ({error}=await db.from('task_dependencies').insert({workspace_id:workspace,predecessor_id:get('predecessor_id'),successor_id:get('id')}));
 } else if(table==='dependency_remove') {
  ({error}=await db.from('task_dependencies').delete().eq('workspace_id',workspace).eq('predecessor_id',get('predecessor_id')).eq('successor_id',get('id')));
 } else if(table==='delete_project') {
  if(get('confirm')!=='yes') throw new Error('Confirmation requise');
  const result=await db.from('projects').delete().eq('id',get('id')).eq('workspace_id',workspace).select('id').single();
  error=result.error;
 } else if(table==='archive_project') {
  if(get('confirm')!=='yes') throw new Error('Confirmation requise');
  const result=await db.from('projects').update({status:'archived'}).eq('id',get('id')).eq('workspace_id',workspace).select('id').single();
  error=result.error;
 } else if(table==='validate_task') {
  const result=await db.from('tasks').update({validated_at:new Date().toISOString()}).eq('id',get('id')).eq('workspace_id',workspace).eq('version',Number(get('version'))).eq('status','done').is('validated_at',null).select('id').single();
  error=result.error;
 } else throw new Error('Action inconnue');
 } catch (problem) {
  if (!(problem instanceof TaskValidationError)) throw problem;
  error={message:problem.message};
 }
 const view=({clients:'clients',artisans:'artisans',edit_artisan:'artisans',invite_artisan:'artisans',cancel_invite:'artisans',projects:'projects',edit_project:'projects',tasks:'tasks',edit_task:'tasks',validate_task:'tasks',planning_save:'planning',planning_dates:'planning',dependency_add:'planning',dependency_remove:'planning',delete_project:'projects',archive_project:'projects'} as Record<string,string>)[table]||'dashboard';
 const back=new URLSearchParams({view});
 if(table==='validate_task'){
  if(['open','pending','mine'].includes(get('return_filter')))back.set('filter',get('return_filter'));
  if(get('return_project')){back.set('view','projects');back.set('project',get('return_project'));back.delete('filter');}
  if(!error)back.set('ok','Travaux validés par le Manager.');
 }
 if(view==='planning'){for(const k of ['project','artisan','from']){if(get(k))back.set(k,get(k));}if(get('id')&&(table!=='planning_save'||error))back.set('edit',get('id'));}
 if(table==='edit_project'){back.set('project',get('id'));if(error)back.set('edit','1');}
 if(table==='edit_task'){
  if(['open','pending','mine'].includes(get('return_filter')))back.set('filter',get('return_filter'));
  if(get('return_project')){back.set('view','projects');back.set('project',get('return_project'));}
  if(error)back.set('task',get('id'));
 }
 if((table==='edit_artisan'&&error)||table==='invite_artisan'||table==='cancel_invite')back.set('person',get('id'));
 if(error&&table==='projects')back.set('new','1');
 if(error&&table==='tasks'){back.set('new','1');back.set('project',get('project_id'));}
 if(error)back.set('erreur',error.message);
 redirect('/?'+back.toString());
}

async function changeStatus(input:{id:string; status:string; version:number; confirmed:boolean}) {
 'use server';
 const {db,workspace}=await session();
 if(!workspace)return {error:'Accès refusé.'};
 const current=await db.from('tasks').select('status,version,validated_at').eq('id',input.id).eq('workspace_id',workspace).maybeSingle();
 if(current.error || !current.data)return {error:current.error?.message||taskConflict};
 let fields;
 try { fields=managerTaskTransition(current.data,input.status,input.version,input.confirmed); }
 catch(problem){ return {error:problem instanceof Error?problem.message:'Statut invalide.'}; }
 if(current.data.status===fields.status && !('validated_at' in fields))return {task:current.data};
 const result=await db.from('tasks').update(fields).eq('id',input.id).eq('workspace_id',workspace).eq('version',current.data.version).select('status,version,validated_at').maybeSingle();
 if(result.error||!result.data)return {error:result.error?.message||taskConflict};
 return {task:result.data};
}

async function changePriority(input:{id:string;version:number;priority:Priority}) {
 'use server';
 const {db,workspace}=await session();
 if(!workspace)return {error:'Accès refusé.'};
 if(!['urgent','high','normal','low'].includes(input.priority)||!Number.isSafeInteger(input.version))return {error:'Priorité de tâche invalide.'};
 const result=await db.from('tasks').update({priority:input.priority}).eq('workspace_id',workspace).eq('id',input.id).eq('version',input.version).neq('status','done').select('priority,version').maybeSingle();
 if(result.error||!result.data)return {error:result.error?.message||taskConflict};
 return {task:{priority:String(result.data.priority),version:Number(result.data.version)}};
}

const navigation=[['dashboard','Tableau de bord','dashboard'],['projects','Chantiers','building'],['tasks','Tâches','tasks'],['planning','Planning','calendar'],['clients','Clients','clients'],['artisans','Artisans','artisans']];
const paths:Record<string,string>={calendar:'M3 5h18v16H3z M7 2v6 M17 2v6 M3 10h18',dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',building:'M3 21h18 M5 21V8l7-5 7 5v13 M9 21v-6h6v6 M9 10h1 M14 10h1',tasks:'M8 5h13 M8 12h13 M8 19h13 M2 5l1 1 2-2 M2 12l1 1 2-2 M2 19l1 1 2-2',clients:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 8h5 M19.5 5.5v5',artisans:'M3 16h18 M5 16v-3a7 7 0 0 1 14 0v3 M12 4v7 M2 19h20',plus:'M12 5v14 M5 12h14',arrow:'M5 12h14 M13 6l6 6-6 6'};
function Glyph({name}:{name:string}){return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]||paths.dashboard}/></svg>}
const projectLabels:Record<string,string>={preparation:'Préparation',in_progress:'En cours',closed:'Clôturé',archived:'Archivé'};
const priorityLabels:Record<string,string>={low:'Basse',normal:'Normale',high:'Haute',urgent:'Urgente'};
function Empty({icon,title,description,href,label}:{icon:string,title:string,description:string,href?:string,label?:string}){return <div className="rm-empty"><div className="rm-empty-icon"><Glyph name={icon}/></div><strong><Tr text={title}/></strong><p><Tr text={description}/></p>{href&&<Link className="rm-text-link" href={href}><Tr text={label}/> <Glyph name="arrow"/></Link>}</div>}
export default async function Home({searchParams}:{searchParams:Promise<{ok?:string,erreur?:string,view?:string,project?:string,new?:string,remove?:string,filter?:string,artisan?:string,from?:string,edit?:string,task?:string,person?:string,liste?:string}>}){
 const {db,user,workspace}=await session();
 const q=await searchParams;
 if(!Object.keys(q).length && await wantsSimpleMode(user.id))redirect('/mode-simple');
 if(!workspace)redirect('/interventions');
 const view=navigation.some(n=>n[0]===q.view)?q.view!:'dashboard';
 const [c,a,p,t]=await Promise.all([
  view==='clients'||view==='projects'?allRows(db.from('clients').select('*').eq('workspace_id',workspace).order('name').order('id')):{data:[],error:null},
  allRows((view==='dashboard'?db.from('artisans').select('id,name,user_id,active'):db.from('artisans').select('*')).eq('workspace_id',workspace).order('name').order('id')),
  allRows((view==='dashboard'?db.from('projects').select('id,name,status,address'):db.from('projects').select('*')).eq('workspace_id',workspace).order('name').order('id')),
  allRows((view==='dashboard'?db.from('tasks').select('id,title,project_id,artisan_id,priority,status,version,start_date,end_date,estimated_minutes,validated_at'):db.from('tasks').select('*')).eq('workspace_id',workspace).order('title').order('id'))
 ]);
 const error=c.error||a.error||p.error||t.error;
 if(error)return <section className="rm-panel" role="alert">Impossible de charger votre espace : {error.message}</section>;
 const clients=c.data??[],artisans=a.data??[],projects=p.data??[],tasks=t.data??[];
 const projectNames=new Map(projects.map(x=>[x.id,x.name]));
 const artisanNames=new Map(artisans.map(x=>[x.id,x.name]));
 const project=projects.find(x=>x.id===q.project);
 const removing=projects.find(x=>x.id===q.remove);
 const editingTask=(view==='tasks'||view==='projects')?tasks.find(x=>x.id===q.task):undefined;
 const taskReturn='/?view='+view+(view==='projects'&&project?'&project='+project.id:'')+(q.filter?'&filter='+encodeURIComponent(q.filter):'');
 const active=projects.filter(x=>x.status!=='closed'&&x.status!=='archived');
 const currentTasks=operationalTasks(tasks,projects);
 const pending=currentTasks.filter(x=>x.status==='done'&&!x.validated_at);
 const done=currentTasks.filter(x=>x.status==='done');
 const progress=currentTasks.length?Math.round(done.length/currentTasks.length*100):0;
 const name=navigation.find(n=>n[0]===view)![1];
 const titles:Record<string,string>={planning:'Planifiez les interventions et leurs dépendances.',projects:'Organisez et suivez vos opérations.',tasks:'Planifiez le travail et validez les interventions.',clients:'Retrouvez les coordonnées de vos clients.',artisans:'Gérez les intervenants de vos chantiers.'};
 const mine=artisans.find(a=>a.user_id===user.id&&a.active);
 const ownTasks=mine?currentTasks.filter(t=>t.artisan_id===mine.id):[];
 const openTasks=currentTasks.filter(x=>x.status!=='done');
 // Estimate workload, not elapsed calendar time. Full planned duration until completion.
 const plannedWork=openTasks;
 const estimates=plannedWork.map(t=>t.estimated_minutes?Number(t.estimated_minutes)/480:t.start_date&&t.end_date?workDays(t.start_date,t.end_date):null);
 const remainingDays=estimates.reduce<number>((sum,n)=>sum+(n??0),0);
 const unplannedCount=estimates.filter(n=>n===null).length;
 const visibleProjects=q.filter==='active'?active:projects;
 const visibleTasks=view==='projects'&&project?tasks.filter(x=>x.project_id===project.id):view==='tasks'&&q.filter==='mine'?ownTasks:view==='tasks'&&q.filter==='open'?openTasks:view==='tasks'&&q.filter==='pending'?pending:currentTasks;
 const isPeople=view==='clients'||view==='artisans';
 const reviewResult=view==='tasks'||view==='projects'?await Promise.all([allRows(db.from('task_quality_checks').select('task_id,check_index,checked_at').eq('workspace_id',workspace).order('task_id').order('check_index')),allRows(db.from('task_reports').select('id,task_id,body,created_at').eq('workspace_id',workspace).order('created_at',{ascending:false}).order('id'))]):null;
 const qualityRows=reviewResult?.[0].data??[],reportRows=reviewResult?.[1].data??[];
 const reviewError=reviewResult?.find(r=>r.error)?.error;

 const catalogue=view==='tasks'&&q.new==='1'?await Promise.all([allRows(db.from('task_templates').select('id,name,category,unit,minutes_per_unit,description,version').eq('workspace_id',workspace).eq('active',true).order('category').order('name').order('id')),allRows(db.from('template_materials').select('id,template_id,name,unit,coefficient,round_up').eq('workspace_id',workspace).order('name').order('id'))]):null;
 const catalogueError=catalogue?.find(r=>r.error)?.error;
 const templates=catalogue?.[0].data??[],templateItems=catalogue?.[1].data??[];
 const editingArtisan=view==='artisans'?artisans.find(x=>x.id===q.person):undefined;
 const memberResult=view==='artisans'?await allRows(db.from('memberships').select('user_id,role,active').eq('workspace_id',workspace).order('workspace_id').order('user_id')):null;
 if(memberResult?.error)return <p role="alert"><Tr text={"Impossible de charger les rôles."}/></p>;
 const roles=memberResult?.data??[];
 const inviteResult=view==='artisans'?await db.rpc('list_artisan_invite_status',{p_workspace:workspace}):null;
 if(inviteResult?.error)return <p role="alert"><Tr text={"Impossible de charger les invitations."}/></p>;
 const invites=(inviteResult?.data??[]) as {artisan_id:string;role:string;expires_at:string;status:string}[];
 const invitation=invites.find(i=>i.artisan_id===editingArtisan?.id);
 const tokenResult=editingArtisan&&invitation?.status==='pending'?await db.rpc('artisan_invite_link',{p_workspace:workspace,p_artisan:editingArtisan.id}):null;
 const inviteLink=tokenResult?.data?SITE_URL+'/invitation/'+String(tokenResult.data):'';
 const inviteStatus:Record<string,string>={pending:'En attente',accepted:'Acceptée',expired:'Expirée',cancelled:'Annulée'};
 const [depResult,materialResult]=await Promise.all([view==='planning'||view==='dashboard'?allRows(db.from('task_dependencies').select('predecessor_id,successor_id').eq('workspace_id',workspace).order('predecessor_id').order('successor_id')):null,view==='dashboard'?allRows(db.from('materials').select('id,project_id,task_id,name,status').eq('workspace_id',workspace).order('id')):null]);
 if(view==='planning'&&depResult?.error)return <p role="alert">Planning : {depResult.error.message}</p>;
 const dependencies=depResult?.data??[];
 return <div className="rm-workspace">
 <ManagerNav active={view} pending={pending.length} project={view==='projects'?project?.id:undefined}/>
 <div className="rm-content"><div className="rm-topline"><span><Tr text={"Votre espace /"}/> <strong><Tr text={name}/></strong></span><span className="rm-role"><Tr text={"● Manager"}/></span></div>
 <header className="rm-heading"><div><p className="rm-eyebrow"><Tr text={"GESTION DE CHANTIER"}/></p><h1>{project&&view==='projects'?project.name:<Tr text={name}/>}</h1><p><Tr text={view==='dashboard'?'Retrouvez en un coup d’œil l’activité de vos chantiers.':titles[view]}/></p></div>{view!=='planning'&&<div className="rm-heading-actions">{view==='dashboard'&&<Link className="rm-primary rm-quick-todo" href="/a-faire?nouvelle=1#todo-title"><Glyph name="plus"/><Tr text={"Nouvelle tâche"}/></Link>}<Link className="rm-primary" href={'/?view='+(view==='dashboard'?'projects':view)+'&new=1'}><Glyph name="plus"/><Tr text={view==='dashboard'||view==='projects'?'Nouveau chantier':view==='tasks'?'Nouvelle tâche':view==='clients'?'Nouveau client':'Nouveau collaborateur'}/></Link></div>}</header>
 {q.erreur&&!(view==='artisans'&&q.new==='1')&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}{q.ok&&<p role="status" className="notice"><Tr text={q.ok}/></p>}

 {view==='planning'&&<Planning tasks={tasks} projects={projects} artisans={artisans} dependencies={dependencies} q={q} save={save}/>}
 {view==='dashboard'&&<>{mine&&<section className="rm-panel"><div className="rm-panel-head"><h2><Tr text={"Mes tâches"}/> <span className="rm-count">{ownTasks.filter(t=>t.status!=='done').length} ouvertes</span></h2><Link href="/?view=tasks&filter=mine"><Tr text={"Mes interventions →"}/></Link></div></section>}<div className="rm-kpis rm-kpis-three">{[{title:'Chantiers actifs',value:active.length,icon:'building',sub:projects.length+' au total',href:'/?view=projects&filter=active'},{title:'Tâches ouvertes',value:openTasks.length,icon:'tasks',sub:openTasks.filter(x=>x.status==='todo').length+' à faire · '+openTasks.filter(x=>x.status==='doing').length+' en cours',href:'/?view=tasks&filter=open'},{title:'À valider',value:pending.length,icon:'tasks',sub:'Interventions terminées',href:'/?view=tasks&filter=pending'}].map(k=><Link className="rm-kpi rm-kpi-link" key={k.title} href={k.href}><div className="rm-kpi-label"><Tr text={k.title}/><span><Glyph name={k.icon}/></span></div><strong>{k.value}</strong><small><Tr text={k.sub}/></small></Link>)}</div>
 <OperationalDashboard tasks={currentTasks.map(t=>({id:t.id,projectId:t.project_id,projectName:projectNames.get(t.project_id)||'',title:t.title,priority:t.priority||'normal',status:t.status,version:t.version,artisanId:t.artisan_id||null,artisanName:artisanNames.get(t.artisan_id??'')||'',endDate:t.end_date||null,days:t.estimated_minutes?Number(t.estimated_minutes)/480:t.start_date&&t.end_date?workDays(t.start_date,t.end_date):null}))} dependencies={dependencies} materials={materialResult?.data??[]} dependencyError={Boolean(depResult?.error)} materialError={Boolean(materialResult?.error)} today={parisDate()} changePriority={changePriority}/>
 <div className="rm-overview"><section className="rm-panel"><div className="rm-panel-head"><h2><Tr text={"Chantiers actifs"}/></h2><Link href="/?view=projects"><Tr text={"Tous les chantiers →"}/></Link></div>{active.length?active.slice(0,6).map(x=>{const list=tasks.filter(t=>t.project_id===x.id);const pct=list.length?Math.round(list.filter(t=>t.status==='done').length/list.length*100):0;return <Link key={x.id} className="rm-project-row" href={'/?view=projects&project='+x.id}><span className="rm-tile"><Glyph name="building"/></span><span className="rm-project-name"><strong>{x.name}</strong><small>{x.address||'Adresse non renseignée'}</small><span className="rm-meter"><i style={{width:pct+'%'}}/></span></span><span>{pct}%</span></Link>}):<Empty icon="building" title="Aucun chantier actif" description="Créez votre premier chantier pour commencer le suivi." href="/?view=projects&new=1" label="Créer un chantier"/>}</section>
 <section className="rm-panel"><div className="rm-panel-head"><h2><Tr text={"Avancement global"}/></h2></div><div className="rm-ring" style={{background:'conic-gradient(#e99a46 '+progress+'%, #edf0f3 0)'}}><div><strong>{progress}%</strong><small><Tr text={"Terminées"}/></small></div></div><div style={{borderTop:'1px solid var(--rm-line)',borderBottom:'1px solid var(--rm-line)',padding:'15px 0',margin:'0 0 16px'}}><div className="between"><span style={{fontWeight:600,fontSize:13}}><Tr text={"Travail restant estimé"}/></span><strong style={{fontSize:24}}>{remainingDays.toLocaleString('fr-FR',{maximumFractionDigits:2})} j</strong></div><p className="muted" style={{margin:'4px 0 0',fontSize:11}}>Charge cumulée des tâches ouvertes sur les chantiers actifs : estimations techniques en journées de 8 h, sinon durée planifiée du lundi au vendredi. Durée entière tant que la tâche n’est pas terminée.</p>{unplannedCount>0&&<Link href="/?view=tasks&filter=open" style={{display:'block',marginTop:8,fontSize:12,color:'#9b5b16'}}>{unplannedCount} tâche{unplannedCount>1?'s':''} sans estimation — à planifier</Link>}</div>{taskStatuses.map(s=><div key={s} className="rm-legend"><span className={'rm-dot '+s}/><span><Tr text={taskLabels[s]}/></span><strong>{currentTasks.filter(x=>x.status===s).length}</strong></div>)}</section></div>
 <section className="rm-panel"><div className="rm-panel-head"><h2><Tr text={"À valider par le Manager"}/></h2><Link href="/?view=tasks&filter=pending"><Tr text={"Voir les tâches →"}/></Link></div>{pending.length?pending.map(x=><div className="rm-project-row" key={x.id}><strong>{x.title}</strong><span className="rm-pill doing"><Tr text={"À valider"}/></span></div>):<Empty icon="tasks" title="Aucune validation en attente" description="Les tâches terminées non validées apparaîtront ici."/>}</section></>}
 {isPeople&&<><section className="rm-panel"><div className="rm-panel-head"><h2><Tr text={name}/> <span className="rm-count">{(view==='clients'?clients:artisans).length}</span></h2></div>{(view==='clients'?clients:artisans).length?<div className="rm-table-wrap"><table className="rm-table"><thead><tr><th><Tr text={"Nom"}/></th><th><Tr text={"Email"}/></th><th><Tr text={"Téléphone"}/></th>{view==='artisans'&&<th><Tr text={"Statut"}/></th>}</tr></thead><tbody>{(view==='clients'?clients:artisans).map(x=><tr key={x.id}><td><span className="rm-person"><span className="rm-avatar">{String(x.name).slice(0,2).toUpperCase()}</span><strong>{view==='artisans'?<Link href={'/?view=artisans&person='+x.id} style={{color:'inherit'}}>{x.name} ✎</Link>:x.name}</strong></span></td><td>{x.email||'—'}</td><td>{x.phone||'—'}</td>{view==='artisans'&&<td><span className={'rm-pill '+(x.active?'done':'todo')}>{x.active?'Actif':'Inactif'}</span>{roles.some(m=>m.user_id===x.user_id&&m.role==='manager'&&m.active)&&<span className="rm-pill" style={{marginLeft:6}}><Tr text={"Manager · Artisan"}/></span>}<span className="muted" style={{marginLeft:6}}>{x.user_id?'Compte associé':inviteStatus[invites.find(i=>i.artisan_id===x.id)?.status||'']||'Sans compte'}</span></td>}</tr>)}</tbody></table></div>:<Empty icon={view} title={'Aucun '+(view==='clients'?'client':'artisan')} description={view==='artisans'?'Ajoutez votre premier collaborateur, avec ou sans compte.':'Ajoutez votre premier contact pour compléter votre annuaire.'} href={'/?view='+view+'&new=1'} label={view==='artisans'?'Nouveau collaborateur':'Ajouter un contact'}/>}</section></>}
 {view==='projects'&&!project&&<section className="rm-panel"><div className="rm-panel-head"><h2><Tr text={q.filter==='active'?'Chantiers actifs':'Liste des chantiers'}/> <span className="rm-count">{visibleProjects.length}</span></h2>{q.filter==='active'&&<Link href="/?view=projects"><Tr text={"Tous les chantiers →"}/></Link>}</div>{visibleProjects.length?<div className="rm-project-grid">{visibleProjects.map(x=>{const list=tasks.filter(t=>t.project_id===x.id);const n=list.filter(t=>t.status==='done').length;const pct=list.length?Math.round(n/list.length*100):0;return <Link className="rm-project-card" key={x.id} href={'/?view=projects&project='+x.id}><div className="rm-project-card-top"><span className="rm-tile"><Glyph name="building"/></span><span className="rm-pill"><Tr text={projectLabels[x.status]||x.status}/></span></div><h3>{x.name}</h3><p>{x.address||'Adresse non renseignée'}</p><small>{clients.find(c=>c.id===x.client_id)?.name||'Sans client'}</small><div className="rm-between"><span>{n}/{list.length} tâches</span><strong>{pct}%</strong></div><span className="rm-meter"><i style={{width:pct+'%'}}/></span></Link>})}</div>:<Empty icon="building" title="Votre premier chantier" description="Ajoutez un chantier, associez un client et commencez à organiser les interventions." href="/?view=projects&new=1" label="Nouveau chantier"/>}</section>}
 {view==='projects'&&project&&<section className="rm-panel"><div className="rm-panel-head"><Link href="/?view=projects"><Tr text={"← Tous les chantiers"}/></Link><span className="rm-pill"><Tr text={projectLabels[project.status]}/></span></div><h2>{project.name}</h2>{visibleTasks.length>0&&visibleTasks.every(x=>x.status==='done')&&project.status!=='closed'&&project.status!=='archived'&&<p className="notice"><Tr text="Travaux terminés · Réception prête"/></p>}<p>{project.address||'Adresse non renseignée'}</p><p>{project.description||'Aucune description'}</p><p className="muted">Client : {clients.find(x=>x.id===project.client_id)?.name||'Non renseigné'}</p><Link className="rm-primary" href={'/?view=tasks&new=1&project='+project.id}><Glyph name="plus"/><Tr text={"Ajouter une tâche"}/></Link> <Link className="button secondary" href={'/?view=projects&project='+project.id+'&edit=1'}><Tr text={"Modifier le chantier"}/></Link> <Link className="button secondary" href={'/photos?project='+project.id}><Tr text={"Photos"}/></Link> <Link className="button secondary" href={'/devis?project='+project.id}><Tr text={"Devis"}/></Link> <Link className="button secondary" href={'/gestion?project='+project.id}><Tr text={"Finances"}/></Link> <ReceptionButton project={project.id} finished={visibleTasks.length>0&&visibleTasks.every(x=>x.status==='done')}/> <Link className="button secondary" style={{color:'#a52b23',borderColor:'#d8a19a',background:'#fff'}} href={'/?view=projects&project='+project.id+'&remove='+project.id}><Tr text={visibleTasks.length?'Archiver le chantier':'Supprimer le chantier'}/></Link></section>}
 {(view==='tasks'||view==='projects'&&project)&&<TaskBoard key={taskReturn} filter={view==='tasks'?q.filter||'':''} project={view==='projects'?project?.id||'':''} changeStatus={changeStatus} validate={save} cards={visibleTasks.map(x=>({id:x.id,status:x.status,version:x.version,validated_at:x.validated_at,title:x.title,projectId:x.project_id,projectName:projectNames.get(x.project_id)||'',body:<><span className={'rm-priority '+x.priority}><Tr text={priorityLabels[x.priority]}/></span><h3><Link href={taskReturn+'&task='+x.id} style={{color:'inherit',textDecoration:'none',display:'flex',justifyContent:'space-between',gap:8}}><CatalogText text={x.title}/><span aria-label="Modifier la tâche" title="Modifier la tâche" style={{color:'#718096'}}>✎</span></Link></h3>{x.description&&<p><CatalogText text={x.description}/></p>}{(x.start_date||x.end_date)&&<p><Tr text="Planning"/> : {x.start_date?x.start_date.split('-').reverse().join('/'):<Tr text="Non défini"/>} → {x.end_date?x.end_date.split('-').reverse().join('/'):<Tr text="Non défini"/>}</p>}<small><Tr text="Artisan"/> : {artisanNames.get(x.artisan_id)||<Tr text="Non affecté"/>}</small>{x.estimated_minutes&&<p><Tr text="Charge estimée :"/> {(Number(x.estimated_minutes)/60).toLocaleString('fr-FR',{maximumFractionDigits:2})} h · {x.work_quantity?x.work_quantity+' '+x.work_unit:''} · {x.crew_size||1} artisan(s) · {((Number(x.estimated_minutes)/60/(x.crew_size||1)+Number(x.wait_hours||0))/8).toLocaleString('fr-FR',{maximumFractionDigits:2})} j estimés</p>}<Link href={'/photos?task='+x.id}><Tr text={"Photos de chantier"}/></Link>{reviewError&&<p role="alert"><Tr text="Contrôles ou comptes rendus indisponibles."/></p>}{Array.isArray(x.technical_snapshot?.checks)&&x.technical_snapshot.checks.length>0&&<details><summary><Tr text="Contrôles qualité"/> ({qualityRows.filter(c=>c.task_id===x.id).length}/{x.technical_snapshot.checks.length})</summary><ul>{(x.technical_snapshot.checks as string[]).map((label,i)=><li key={i}>{qualityRows.some(c=>c.task_id===x.id&&c.check_index===i)?'✓':'○'} {label}</li>)}</ul></details>}{reportRows.some(r=>r.task_id===x.id)&&<details><summary><Tr text="Comptes rendus"/> ({reportRows.filter(r=>r.task_id===x.id).length})</summary>{reportRows.filter(r=>r.task_id===x.id).map((r,i)=><div key={i}><small>{new Date(r.created_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})}</small><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}><CatalogText text={r.body}/></p></div>)}</details>}</>}))} empty={<Empty icon="tasks" title={q.filter==='pending'?'Aucune validation en attente':q.filter==='open'?'Aucune tâche ouverte':'Aucune tâche'} description={q.filter==='pending'?'Toutes les tâches terminées sont validées.':q.filter==='open'?'Toutes les tâches sont terminées ou aucune tâche n’a été créée.':'Créez une tâche pour répartir le travail.'} href={projects.length?'/?view=tasks&new=1'+(project?'&project='+project.id:''):'/?view=projects&new=1'} label={projects.length?'Créer une tâche':'Créer un chantier d’abord'}/>}/>}
 {removing&&view==='projects'&&<div className="rm-modal-backdrop"><section className="rm-modal" role="dialog" aria-modal="true" aria-labelledby="remove-title"><h2 id="remove-title">{tasks.some(t=>t.project_id===removing.id)?'Archiver':'Supprimer'} le chantier ?</h2><p><strong>{removing.name}</strong></p><p>{tasks.some(t=>t.project_id===removing.id)?'Les tâches et leur historique seront conservés. Le chantier ne sera plus actif.':'Cette suppression est définitive. Les clients et artisans ne seront pas supprimés.'}</p><form action={save} className="stack"><input type="hidden" name="table" value={tasks.some(t=>t.project_id===removing.id)?'archive_project':'delete_project'}/><input type="hidden" name="id" value={removing.id}/><label className="check"><input type="checkbox" name="confirm" value="yes" required/><Tr text={"Je confirme cette opération."}/></label><div className="rm-form-actions"><Link href={'/?view=projects&project='+removing.id}><Tr text={"Annuler"}/></Link><button style={{background:'#a52b23',borderColor:'#a52b23'}}><Tr text={"Confirmer"}/></button></div></form></section></div>}
 {view==='projects'&&project&&q.edit==='1'&&<div className="rm-modal-backdrop"><section className="rm-modal" role="dialog" aria-modal="true" aria-labelledby="edit-project-title"><div className="rm-panel-head"><h2 id="edit-project-title"><Tr text={"Modifier le chantier"}/></h2><Link className="rm-close" aria-label="Annuler" href={'/?view=projects&project='+project.id}>×</Link></div>{q.erreur&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}<form action={save} className="stack"><input type="hidden" name="table" value="edit_project"/><input type="hidden" name="id" value={project.id}/><label><Tr text={"Nom du chantier"}/><input name="name" defaultValue={project.name} required/></label><AddressField initial={project.address||''}/><ProjectClientField key={project.id} clients={clients} initial={project.client_id||''}/><label><Tr text={"Statut"}/><select name="status" defaultValue={project.status} required>{Object.entries(projectLabels).map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}</select></label><label><Tr text={"Description"}/><textarea name="description" defaultValue={project.description||''}/></label><div className="rm-form-actions"><Link href={'/?view=projects&project='+project.id}><Tr text={"Annuler"}/></Link><Submit className="rm-primary"><Tr text={"OK"}/></Submit></div></form></section></div>}
 {editingArtisan&&<div className="rm-modal-backdrop"><section className="rm-modal" role="dialog" aria-modal="true" aria-labelledby="edit-artisan-title"><div className="rm-panel-head"><h2 id="edit-artisan-title"><Tr text={"Modifier l’artisan"}/></h2><Link className="rm-close" href="/?view=artisans" aria-label="Annuler">×</Link></div>{q.erreur&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}<form action={save} className="stack"><input type="hidden" name="table" value="edit_artisan"/><input type="hidden" name="id" value={editingArtisan.id}/><label><Tr text={"Nom"}/><input name="name" required defaultValue={editingArtisan.name}/></label><label><Tr text={"Email (facultatif)"}/><input type="email" name="email" defaultValue={editingArtisan.email||''}/></label><label><Tr text={"Téléphone (facultatif)"}/><input type="tel" name="phone" defaultValue={editingArtisan.phone||''}/></label><label className="check"><input type="checkbox" name="active" value="yes" defaultChecked={editingArtisan.active} style={{width:18,minHeight:0,height:18}}/><Tr text={"Artisan actif"}/></label><label className="check"><input type="checkbox" name="manager" value="yes" disabled={!editingArtisan.user_id} defaultChecked={roles.some(m=>m.user_id===editingArtisan.user_id&&m.role==='manager'&&m.active)} style={{width:18,minHeight:0,height:18}}/><Tr text={"Droits Manager"}/></label><p className="muted"><Tr text={"Le rôle Manager donne accès à tous les chantiers et réglages de cet espace. Pour une fiche sans compte, utilisez l’invitation ci-dessous afin de choisir le rôle."}/></p><Submit className="rm-primary"><Tr text={"OK"}/></Submit></form>{!editingArtisan.user_id&&<><hr/><h2><Tr text={"Invitation utilisateur"}/></h2><p className="muted"><Tr text={"Le lien est personnel, valable sept jours et utilisable uniquement avec l’adresse e-mail invitée et confirmée."}/></p>{invitation&&<p className="notice">Invitation : {inviteStatus[invitation.status]} · {invitation.role==='manager'?'Manager':'Artisan'}{invitation.status==='pending'?' · jusqu’au '+new Date(invitation.expires_at).toLocaleDateString('fr-FR'):''}</p>}{tokenResult?.error&&<p role="alert"><Tr text={"Impossible de charger le lien."}/></p>}{inviteLink&&<InvitationShare url={inviteLink} email={editingArtisan.email||''} role={invitation?.role||'artisan'}/>}{invitation?.status==='pending'&&!inviteLink&&!tokenResult?.error&&<p className="muted"><Tr text={"Ancienne invitation : renouvelez-la pour obtenir un lien personnel."}/></p>}{invitation?.status==='pending'&&<form action={save} style={{marginTop:8}}><input type="hidden" name="table" value="cancel_invite"/><input type="hidden" name="id" value={editingArtisan.id}/><Submit className="secondary" confirm="Annuler cette invitation et rendre son lien inutilisable ?"><Tr text={"Annuler l’invitation"}/></Submit></form>}<form action={save} className="stack" style={{marginTop:12}}><input type="hidden" name="table" value="invite_artisan"/><input type="hidden" name="id" value={editingArtisan.id}/><label><Tr text={"Rôle à activer"}/><select name="invite_role" defaultValue={invitation?.role||'artisan'}><option value="artisan"><Tr text={"Artisan"}/></option><option value="manager"><Tr text={"Manager et artisan"}/></option></select></label>{editingArtisan.email&&editingArtisan.active?<Submit className="secondary" confirm={invitation?.status==='pending'?'Renouveler ? L’ancien lien ne sera plus valable.':undefined}><Tr text={invitation?'Renouveler l’invitation':'Créer le lien d’invitation'}/></Submit>:<p className="muted"><Tr text={"Enregistrez une adresse e-mail et activez la fiche pour inviter cette personne."}/></p>}</form></>}</section></div>}
 {editingTask&&<div className="rm-modal-backdrop"><section className="rm-modal" role="dialog" aria-modal="true" aria-labelledby="edit-task-title"><div className="rm-panel-head"><h2 id="edit-task-title"><Tr text={"Modifier la tâche"}/></h2><Link className="rm-close" href={taskReturn} aria-label="Annuler">×</Link></div>{q.erreur&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}<form action={save} className="stack"><input type="hidden" name="table" value="edit_task"/><input type="hidden" name="id" value={editingTask.id}/><input type="hidden" name="version" value={editingTask.version}/><input type="hidden" name="return_filter" value={q.filter||''}/><input type="hidden" name="return_project" value={view==='projects'&&project?project.id:''}/><label><Tr text={"Titre"}/><input name="name" required defaultValue={editingTask.title}/></label><p className="muted">Chantier : {projects.find(p=>p.id===editingTask.project_id)?.name}</p><label><Tr text={"Artisan"}/><select name="artisan_id" defaultValue={editingTask.artisan_id||''}><option value=""><Tr text={"Non affectée"}/></option>{artisans.filter(a=>a.active||a.id===editingTask.artisan_id).map(a=><option key={a.id} value={a.id}>{a.name}{a.user_id===user.id?' (moi)':''}</option>)}</select></label><label><Tr text={"Priorité"}/><select name="priority" defaultValue={editingTask.priority} required>{Object.entries(priorityLabels).map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}</select></label><EditTaskStatus key={"status:"+editingTask.id+":"+editingTask.version} status={editingTask.status} validated={Boolean(editingTask.validated_at)}/><div className="grid"><label><Tr text={"Début prévu"}/><input type="date" name="start_date" defaultValue={editingTask.start_date||''}/></label><label><Tr text={"Fin prévue"}/><input type="date" name="end_date" defaultValue={editingTask.end_date||''}/></label></div><LabourDuration key={"duration:"+editingTask.id+":"+editingTask.version} initial={editingTask.estimated_minutes?String(Number(editingTask.estimated_minutes)/60):''}/><div className="grid"><label><Tr text={"Nombre d’artisans"}/><input name="crew_size" type="number" min="1" max="100" step="1" required defaultValue={editingTask.crew_size||1}/></label><label><Tr text={"Attente / séchage (h)"}/><input name="wait_hours" type="number" min="0" max="100000" step=".01" required defaultValue={editingTask.wait_hours||0}/></label></div><p className="muted"><Tr text={"Les dates existantes restent modifiables indépendamment de la charge."}/></p><label><Tr text={"Description"}/><textarea name="description" defaultValue={editingTask.description||''}/></label><Link href={'/?view=planning&project='+editingTask.project_id+'&edit='+editingTask.id}><Tr text={"Modifier les dépendances dans le planning →"}/></Link><Submit className="rm-primary"><Tr text={"OK"}/></Submit></form></section></div>}
 {q.new==='1'&&view!=='dashboard'&&view!=='planning'&&<div className="rm-modal-backdrop"><section className="rm-modal" role="dialog" aria-modal="true" aria-labelledby="create-title"><div className="rm-panel-head"><h2 id="create-title"><Tr text={view==='clients'?'Nouveau client':view==='artisans'?'Nouveau collaborateur':view==='projects'?'Nouveau chantier':'Nouvelle tâche'}/></h2><Link className="rm-close" href={'/?view='+view} aria-label="Fermer">×</Link></div>{view==='artisans'?<>{q.erreur&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}<ArtisanCreationForm action={save}/></>:view==='tasks'&&!projects.length?<Empty icon="building" title="Un chantier est nécessaire" description="Créez d’abord un chantier pour lui associer des tâches." href="/?view=projects&new=1" label="Créer un chantier"/>:<form action={save} className="stack"><input type="hidden" name="table" value={view}/>{view==='tasks'?<>{catalogueError&&<p role="alert" className="notice error">Catalogue indisponible : {catalogueError.message}</p>}<TemplateFields templates={templates} items={templateItems}/></>:<label><Tr text={"Nom"}/><input name="name" required placeholder={view==='projects'?'Ex. Rénovation appartement':'Nom complet'}/></label>}{view==='clients'?<><label><Tr text={"Adresse e-mail (facultatif)"}/><input type="email" name="email" maxLength={254} autoComplete="email"/></label><label><Tr text={"Téléphone (facultatif)"}/><input type="tel" name="phone" maxLength={100} autoComplete="tel"/></label></>:view==='projects'?<><AddressField/><ProjectClientField clients={clients}/><label><Tr text={"Description"}/><textarea name="description"/></label><ProjectPlanField/></>:<><label><Tr text={"Chantier"}/><select name="project_id" defaultValue={project?.id||projects[0]?.id} required>{projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label><Tr text={"Artisan"}/><select name="artisan_id"><option value=""><Tr text={"Non affectée"}/></option>{artisans.filter(x=>x.active).map(x=><option key={x.id} value={x.id}>{x.name}{x.user_id===user.id?' (moi)':''}</option>)}</select></label><label><Tr text={"Priorité"}/><select name="priority" defaultValue="normal" required>{Object.entries(priorityLabels).map(([v,l])=><option key={v} value={v}><Tr text={l}/></option>)}</select></label><div className="grid"><label><Tr text={"Début prévu"}/><input type="date" name="start_date"/></label><label><Tr text={"Fin prévue"}/><input type="date" name="end_date"/></label></div><label><Tr text={"Description"}/><textarea name="description"/></label></>}<div className="rm-form-actions"><Link href={'/?view='+view}><Tr text={"Annuler"}/></Link><Submit className="rm-primary"><Tr text={"Créer"}/></Submit></div></form>}</section></div>}
 {view==='dashboard'&&<MaterialChecklists key={workspace+(isList(q.liste)?q.liste:'')} initial={isList(q.liste)?q.liste:undefined} workspace={workspace}/>}
 </div></div>;
}

type PlanTask={id:string;title:string;project_id:string;artisan_id:string|null;status:string;start_date:string|null;end_date:string|null;version:number};
type PlanProject={id:string;name:string;status:string};
type PlanArtisan={id:string;name:string};
type Dependency={predecessor_id:string;successor_id:string};
function Planning({tasks,projects,artisans,dependencies,q,save}:{tasks:PlanTask[],projects:PlanProject[],artisans:PlanArtisan[],dependencies:Dependency[],q:{project?:string;artisan?:string;from?:string;edit?:string;erreur?:string},save:(f:FormData)=>Promise<void>}){
 const projectNames=new Map(projects.map(x=>[x.id,x.name]));
 const artisanNames=new Map(artisans.map(x=>[x.id,x.name]));
 const day=86400000;
 const today=parisDate();
 const parsed=q.from&&/^\d{4}-\d{2}-\d{2}$/.test(q.from)?Date.parse(q.from):NaN;
 const base=Number.isFinite(parsed)?parsed:Date.parse(today);
 const date=(n:number)=>new Date(base+n*day).toISOString().slice(0,10);
 const fmt=(v:string)=>v.split('-').reverse().join('/');
 const rows=operationalTasks(tasks,projects).filter(t=>(!q.project||t.project_id===q.project)&&(!q.artisan|| (q.artisan==='unassigned'?!t.artisan_id:t.artisan_id===q.artisan)));
 const edit=rows.find(t=>t.id===q.edit);
 const link=(extra:Record<string,string>)=>{const p=new URLSearchParams({view:'planning',from:date(0)});if(q.project)p.set('project',q.project);if(q.artisan)p.set('artisan',q.artisan);for(const [k,v] of Object.entries(extra))p.set(k,v);return '/?'+p.toString()};
 const hidden=<><input type="hidden" name="project" value={q.project||''}/><input type="hidden" name="artisan" value={q.artisan||''}/><input type="hidden" name="from" value={date(0)}/></>;
 const depName=(id:string)=>tasks.find(t=>t.id===id)?.title||'Tâche indisponible';
 return <section className="rm-panel"><div className="rm-panel-head"><h2><Tr text={"Planning sur 28 jours"}/></h2><Link href="/?view=planning"><Tr text={"Aujourd’hui"}/></Link></div>
 <form method="get" className="grid"><input type="hidden" name="view" value="planning"/><label><Tr text={"Chantier"}/><select name="project" defaultValue={q.project||''}><option value=""><Tr text={"Tous les chantiers"}/></option>{projects.filter(p=>p.status!=='archived').map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label><Tr text={"Artisan"}/><select name="artisan" defaultValue={q.artisan||''}><option value=""><Tr text={"Tous les artisans"}/></option><option value="unassigned"><Tr text={"Non affectées"}/></option>{artisans.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label><Tr text={"À partir du"}/><input type="date" name="from" defaultValue={date(0)}/></label><button><Tr text={"Afficher"}/></button></form>
 <div className="between" style={{margin:'18px 0'}}><Link className="button secondary" href={link({from:date(-28)})}>← 28 jours</Link><strong>{fmt(date(0))} – {fmt(date(27))}</strong><Link className="button secondary" href={link({from:date(28)})}>28 jours →</Link></div>
 <div className="rm-table-wrap"><table style={{minWidth:1050,tableLayout:'fixed',fontSize:12}}><colgroup><col style={{width:240}}/>{Array.from({length:28},(_,i)=><col key={i}/>)}</colgroup><thead><tr><th><Tr text={"Tâche / artisan"}/></th>{Array.from({length:28},(_,i)=><th key={i} style={{padding:'8px 0',textAlign:'center',background:date(i)===today?'#fde6c9':'#f5f7fa'}}>{date(i).slice(8)}<br/>{date(i).slice(5,7)}</th>)}</tr></thead><tbody>{rows.map(t=><tr key={t.id}><td><Link href={link({edit:t.id})}><strong>{t.title}</strong></Link><br/><small>{projectNames.get(t.project_id)} · {artisanNames.get(t.artisan_id??'')||'Non affectée'}</small>{(!t.start_date||!t.end_date)&&<div className="muted"><Tr text={"À planifier"}/></div>}{t.end_date&&t.end_date<today&&t.status!=='done'&&<div className="late"><Tr text={"En retard"}/></div>}{dependencies.filter(d=>d.successor_id===t.id).map(d=><div key={d.predecessor_id} className="muted">Après : {depName(d.predecessor_id)}</div>)}</td>{Array.from({length:28},(_,i)=>{const d=date(i);const on=!!t.start_date&&!!t.end_date&&d>=t.start_date&&d<=t.end_date;return <td key={i} style={{padding:'10px 0',background:d===today?'#fff5e8':undefined,borderLeft:'1px solid #edf0f3'}}>{on&&<Link aria-label={'Modifier '+t.title} href={link({edit:t.id})} style={{display:'block',height:21,background:t.status==='done'?'#4da98b':t.status==='doing'?'#6489b0':'#e99a46',borderRadius:d===t.start_date?'4px 0 0 4px':d===t.end_date?'0 4px 4px 0':0}}/>}</td>})}</tr>)}</tbody></table></div>
 {!rows.length&&<p className="muted"><Tr text={"Aucune tâche dans cette sélection."}/></p>}
 <p className="muted">Orange : à faire · Bleu : en cours · Vert : terminée. Cliquez sur une tâche ou une barre pour modifier les dates.</p>
 {edit&&<div className="rm-modal-backdrop"><section className="rm-modal" role="dialog" aria-modal="true" aria-labelledby="plan-edit"><div className="rm-panel-head"><h2 id="plan-edit">{edit.title}</h2><Link className="rm-close" aria-label="Annuler les modifications" href={link({edit:''})}>×</Link></div>{q.erreur&&<p role="alert" className="notice error"><Tr text={q.erreur}/></p>}<form action={save} className="stack">{hidden}<input type="hidden" name="table" value="planning_save"/><input type="hidden" name="id" value={edit.id}/><input type="hidden" name="version" value={edit.version}/><label><Tr text={"Début prévu"}/><input type="date" name="start_date" defaultValue={edit.start_date||''}/></label><label><Tr text={"Fin prévue"}/><input type="date" name="end_date" defaultValue={edit.end_date||''}/></label><fieldset style={{border:'1px solid #dbe2eb',borderRadius:8,padding:12,margin:0}}><legend><Tr text={"Dépendances — tâches précédentes"}/></legend><p className="muted" style={{margin:'0 0 10px'}}><Tr text={"Cochez les tâches qui doivent être terminées avant celle-ci. Décochez pour retirer une dépendance."}/></p>{tasks.filter(t=>t.project_id===edit.project_id&&t.id!==edit.id).map(t=><label key={t.id} className="check" style={{padding:'6px 0'}}><input type="checkbox" name="predecessors" value={t.id} defaultChecked={dependencies.some(d=>d.predecessor_id===t.id&&d.successor_id===edit.id)} style={{width:18,minHeight:0,height:18,flexShrink:0}}/>{t.title}</label>)}{!tasks.some(t=>t.project_id===edit.project_id&&t.id!==edit.id)&&<p className="muted"><Tr text={"Aucune autre tâche dans ce chantier."}/></p>}</fieldset><Submit className="rm-primary"><Tr text={"OK"}/></Submit></form></section></div>}
 </section>;
}
