import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/lib/database.types';
import {createClient} from '@/lib/supabase/server';
import {managerMembership} from '@/lib/workspace';
import {allRows,inBatches} from '@/lib/paged';
import {asRecord,isProjectId} from '@/lib/renov-ai-plan';
import {mentioned} from '@/lib/draft-assistant';
import {classify,excerpt,fold,place,stockTerms,type Source,type Intent} from '@/lib/assistant-query';
import {lists} from '@/lib/checklists';
import {translate} from '@/lib/i18n';
import {operationalPlan} from '@/lib/operational-planning';
import {parisDate} from '@/lib/paris-date';
import type {ReceiptSnapshot} from '@/lib/reception';

const send=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(status:number)=>send({error:true},status);
const projectLink=(id:string)=>'/?view=projects&project='+id;
const date=(d:string)=>d.slice(0,10).split('-').reverse().join('/');
const intents:Intent[]=['priority','blocked','workload','stock','supply','late','progress','today','tomorrow'];
type Db=SupabaseClient<Database>;
type Tr=(fr:string,ar:string)=>string;
async function documents(db:Db,w:string,names:Map<string,string>,project:string,t:Tr){
 const [quotes,visits,reserves,tasks]=await Promise.all([
  allRows(db.from('detailed_quotes').select('id,project_id,reference,title,notes,lines,issued_on,total_ttc').eq('workspace_id',w)
   .match(project?{project_id:project}:{}).order('issued_on',{ascending:false}).order('id')),
  allRows(db.from('project_receptions').select('id,project_id,visit_date,notes').eq('workspace_id',w)
   .match(project?{project_id:project}:{}).order('visit_date',{ascending:false}).order('id')),
  allRows(db.from('reception_reservations').select('reception_id,title,description,resolved_at,due_date').eq('workspace_id',w)
   .match(project?{project_id:project}:{}).order('id')),
  allRows(db.from('tasks').select('id,title,project_id').eq('workspace_id',w).match(project?{project_id:project}:{}).order('id')),
 ]);
 if(!quotes.data||!visits.data||!reserves.data||!tasks.data)throw Error();
 const [signed,reports]=await Promise.all([
  inBatches(visits.data.map(x=>x.id),ids=>allRows(db.from('reception_signed_records').select('reception_id,snapshot').eq('workspace_id',w).in('reception_id',ids).order('reception_id'))),
  inBatches(tasks.data.map(x=>x.id),ids=>allRows(db.from('task_reports').select('task_id,created_at,body').eq('workspace_id',w).in('task_id',ids).order('created_at',{ascending:false}).order('id'))),
 ]);
 if(!signed.data||!reports.data)throw Error();
 const result:Source[]=[];
 const join=(parts:unknown[])=>parts.filter(x=>typeof x==='string'&&x).join(' · ');
 for(const q of quotes.data){
  const lines=Array.isArray(q.lines)?q.lines.map(l=>asRecord(l).label):[];
  result.push({title:join([t('Devis','عرض سعر'),q.reference,q.title,names.get(q.project_id)]),
   body:join([date(q.issued_on),Number(q.total_ttc).toFixed(2)+t(' € TTC',' € شامل الضريبة'),q.notes,...lines]),href:'/devis?print='+q.id});
 }
 const snapshots=new Map(signed.data.map(x=>[x.reception_id,x.snapshot as unknown as ReceiptSnapshot]));
 const byVisit=new Map<string,typeof reserves.data>();
 for(const r of reserves.data){
  const list=byVisit.get(r.reception_id)??[];
  list.push(r);byVisit.set(r.reception_id,list);
 }
 for(const r of visits.data){
  const snapshot=snapshots.get(r.id);
  const title=join([t('Réception des travaux','محضر الاستلام'),names.get(r.project_id),date(r.visit_date)]);
  const reservations=(rows:ReceiptSnapshot['reserves'])=>rows.map(x=>join([t('Réserve','تحفظ'),x.title,x.description,
   x.due_date&&date(x.due_date),x.resolved_at?t('Levée','تم الحل'):t('À lever','مفتوح')]));
  result.push({title,body:join([r.notes,...reservations(byVisit.get(r.id)??[])]),href:'/documents?type=reception&project='+r.project_id+'&reception='+r.id});
  if(snapshot)result.push({title:title+' · '+t('Signé','موقع'),body:join([snapshot.notes,...reservations(snapshot.reserves??[])]),href:'/api/reception-pdf?id='+r.id});
 }
 const taskMap=new Map(tasks.data.map(task=>[task.id,task]));
 for(const report of reports.data){
  const task=taskMap.get(report.task_id);
  if(task)result.push({title:join([t('Compte rendu','تقرير'),names.get(task.project_id),task.title,date(parisDate(new Date(report.created_at)))]),
   body:report.body,href:projectLink(task.project_id)});
 }
 return result;
}

export async function POST(request:Request){
 if(!request.headers.get('content-type')?.startsWith('application/json'))return fail(415);
 const client=await createClient();
 const {data:{user}}=await client.auth.getUser();
 if(!user)return fail(401);
 const b=asRecord(await request.json().catch(()=>null));
 const {data:membership,error}=await managerMembership(client,user.id);
 if(error||!membership||membership.workspace_id!==b.workspace)return fail(403);
 const db=client as Db,w=membership.workspace_id;
 const locale=b.lang==='ar'?'ar':'fr';
 const t:Tr=(fr,ar)=>locale==='ar'?ar:fr;
 const query=typeof b.query==='string'?b.query.trim():'';
 if(query.length>4000||typeof b.action!=='string'||!['documents','ask','tasks','report'].includes(b.action))return fail(400);
 let project=isProjectId(b.project)?b.project:'';
 if(b.project&&!project)return fail(400);
 const previous=intents.find(i=>i===b.previous);
 const intent=classify(query,previous);
 const answer=(summary:string,items:Source[]=[],total=items.length)=>send({summary,items:items.slice(0,12),total,intent,project});
 if(b.action==='ask'&&!intent)return answer(t('Précisez votre demande. Je peux consulter les priorités, blocages, retards, charges, stocks et livraisons.','اسأل عن الأولويات أو العوائق أو التأخير أو عبء العمل أو المخزون.'));
 if(b.action==='ask'&&intent==='stock'){
  const q=fold(query),key=place(q);
  const {data}=await allRows(db.from('material_checklist_items').select('label,quantity,checked,list_key').eq('workspace_id',w)
   .match(key?{list_key:key}:{}).order('label').order('id'));
  if(!data)return fail(503);
  const rows=data.filter(x=>key||!/garage|مراب|كراج/.test(q)||x.list_key.startsWith('garage')).filter(x=>!/(non coche|a verifier|manque|غير محدد)/.test(q)||!x.checked).map(x=>({
   title:x.label,body:[translate(locale,lists.find(l=>l[0]===x.list_key)?.[1]??''),x.quantity,x.checked?t('Coché','محدد'):t('À vérifier','للمراجعة')].filter(Boolean).join(' · '),
   href:'/?view=dashboard&liste='+x.list_key+'#checklists-materiel',
  }));
  const {items,total}=excerpt(rows,stockTerms(q).join(' '));
  return answer(total?t('Inventaire de l’espace. Une case vide indique un contrôle à faire.','جرد مساحة العمل. الخانة الفارغة تعني أن التحقق مطلوب.'):
   t('Aucune ligne correspondante. Le stock réel reste à vérifier.','لا توجد نتيجة مطابقة. تحقق من المخزون الفعلي.'),items,total);
 }
 const docs=b.action==='documents';
 const {data:projects}=await allRows(db.from('projects').select('id,name,status').eq('workspace_id',w).order('id'));
 if(!projects)return fail(503);
 const eligible=projects.filter(p=>docs||['preparation','in_progress'].includes(p.status));
 if(project&&!eligible.some(p=>p.id===project))return fail(409);
 if(!project&&b.action==='ask'){
  const found=mentioned(eligible,query);
  if(found.length>1)return answer(t('Plusieurs chantiers correspondent. Sélectionnez-en un.','اختر مشروعا واحدا من القائمة.'));
  if(found.length===1)project=found[0].id;
 }
 const names=new Map(eligible.filter(p=>!project||project===p.id).map(p=>[p.id,p.name]));
 if(docs){
  try{
   const sources=await documents(db,w,names,project,t);
   const normalized=fold(query);
   const type=/(^| )devis( |$)|عرض سعر/.test(normalized)?t('Devis','عرض سعر'):
    /(^| )pv( |$)|reception|محضر/.test(normalized)?t('Réception des travaux','محضر الاستلام'):
    /compte rendu|تقرير/.test(normalized)?t('Compte rendu','تقرير'):'';
   const terms=type?normalized.replace(/\b(devis|pv|reception|compte rendu|dit|parle|concernant)\b|عرض سعر|محضر الاستلام|تقرير/g,' '):query;
   const {items,total}=excerpt(type?sources.filter(s=>s.title.startsWith(type)):sources,terms);
   return answer(total?t('Extraits des documents de cet espace','مقتطفات من مستندات مساحة العمل'):t('Aucun document correspondant.','لا توجد مستندات مطابقة.'),items,total);
  }catch{return fail(503);}
 }
 const filter=project?{project_id:project}:{};
 const {data:tasks}=await allRows(db.from('tasks').select('id,title,project_id,artisan_id,priority,status,version,start_date,end_date,estimated_minutes')
   .eq('workspace_id',w).match(filter).order('id'));
 if(!tasks)return fail(503);
 const active=tasks.filter(x=>names.has(x.project_id));
 if(b.action==='tasks'||b.action==='report'){
  if(!project)return fail(400);
  if(b.action==='tasks')return send({tasks:active.map(({id,title})=>({id,name:title}))});
  if(b.confirmed!==true||!query||!active.some(x=>x.id===b.task))return fail(400);
  const {error}=await db.from('task_reports').insert({task_id:String(b.task),workspace_id:w,author_id:user.id,body:query});
  return error?fail(409):send({saved:true});
 }
 const [artisans,deps,materials]=await Promise.all([
  allRows(db.from('artisans').select('id,name').eq('workspace_id',w).order('id')),
  allRows(db.from('task_dependencies').select('predecessor_id,successor_id').eq('workspace_id',w).order('predecessor_id').order('successor_id')),
  allRows(db.from('materials').select('id,name,task_id,project_id,status,quantity,unit,received_quantity,needed_on').eq('workspace_id',w).match(filter).order('id')),
 ]);
 if(!artisans.data||!deps.data||!materials.data)return fail(503);
 const supplies=materials.data.filter(x=>names.has(x.project_id)&&x.status!=='received');
 const people=new Map(artisans.data.map(x=>[x.id,x.name]));
 const today=parisDate(),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
 const plan=operationalPlan(active.map(task=>({id:task.id,projectId:task.project_id,projectName:names.get(task.project_id)!,
  title:task.title,priority:task.priority,status:task.status,version:task.version,artisanId:task.artisan_id,
  artisanName:people.get(task.artisan_id??'')??t('Non affectée','غير مسندة'),endDate:task.end_date,
  days:task.estimated_minutes==null?null:Number(task.estimated_minutes)/480})),deps.data,supplies,today);
 const scope=project?names.get(project)+' · ':'';
 if(intent==='workload')return answer(scope+t('Charge prévue sur les tâches ouvertes, en journées de 8 h','العمل المخطط للمهام المفتوحة، يوم من ٨ ساعات'),
  plan.loads.map(x=>({title:x.name,body:x.count+t(' tâche(s) · ',' مهام · ')+x.days.toFixed(2)+t(' j · sans durée estimée ',' يوم · دون مدة ')+x.unknown,href:'/?view=dashboard'})));
 if(intent==='supply')return answer(scope+t('Matériel restant à réceptionner','المواد المتبقية للاستلام'),
  supplies.map(m=>({title:m.name,body:[names.get(m.project_id),Number(Math.max(0,m.quantity-m.received_quantity).toFixed(3))+' '+m.unit,
   m.status==='ordered'?t('Commandé','تم الطلب'):t('À commander','للطلب'),m.needed_on&&date(m.needed_on)].filter(Boolean).join(' · '),href:'/materiel?project='+m.project_id})));
 if(intent==='progress'){
  const counts=new Map<string,{total:number;done:number}>();
  for(const task of active){
   const x=counts.get(task.project_id)??{total:0,done:0};x.total++;if(task.status==='done')x.done++;counts.set(task.project_id,x);
  }
  return answer(t('Tâches terminées sur le total du chantier','المهام المنجزة من إجمالي المشروع'),Array.from(names,([id,title])=>{
   const count=counts.get(id);
   return {title,body:count?count.done+' / '+count.total:t('Aucune tâche','لا مهام'),href:projectLink(id)};
  }));
 }
 const day=intent==='tomorrow'?tomorrow:today;
 const scheduled=new Set(active.filter(x=>x.start_date&&x.start_date<=day&&(x.end_date||x.start_date)>=day||!x.start_date&&x.end_date===day).map(x=>x.id));
 const rows=plan.rows.filter(x=>intent==='blocked'?x.blocked||x.missing.length:intent==='late'?x.endDate&&x.endDate<today:
  intent==='today'||intent==='tomorrow'?scheduled.has(x.id):true);
 const summary=intent==='blocked'?t('Prérequis ouverts ou fournitures en attente','متطلبات أو مواد قيد الانتظار'):
  intent==='late'?t('Échéance dépassée','تجاوز الموعد'):intent==='today'||intent==='tomorrow'?t('Tâches ouvertes prévues le ','المهام المفتوحة بتاريخ ')+date(day):
  t('Tâches ouvertes par priorité','المهام المفتوحة حسب الأولوية');
 return answer(scope+summary,rows.map(x=>({title:x.title,href:projectLink(x.projectId),
  body:[x.projectName,x.artisanName,x.endDate&&date(x.endDate),x.blocked&&t('Prérequis · ','المتطلبات · ')+x.predecessors.join(', '),
   x.missing.length?t('En attente · ','بانتظار ')+x.missing.map(m=>m.name).join(', '):''].filter(Boolean).join(' · ')})));
}
