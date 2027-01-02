'use client';

import {useRef,useState,type ComponentProps} from 'react';
import {useLocale} from '@/components/Language';
import type {Named} from '@/lib/voice-plan';
import {excerpt,type Answer,type Source} from '@/lib/assistant-query';
import Planner from './planner';
import Dictation from './dictation';
import Voice from './voice';
import css from './assistant.module.css';

type Mode='create'|'ask'|'documents'|'report';
const tabs=[
 ['create','Créer et planifier','إنشاء وتخطيط'],['ask','Consulter','استعلام'],
 ['documents','Documents','المستندات'],['report','Compte rendu','تقرير'],
] as const;
const examples=[
 ['Priorités','الأولويات'],['Blocages','العقبات'],['Retards','المهام المتأخرة'],['Charge','عبء العمل'],
 ['Avancement','التقدم'],['À commander et à livrer','المواد المطلوبة'],['Camion','الشاحنة'],['Garage 1','المرآب 1'],
];
const speak=(a:Answer)=>[a.summary,String(a.total),...a.items.slice(0,3).map(x=>x.title+'. '+x.body)].join('. ');
async function extract(file:File){
 if(file.size>12*1024*1024)throw Error();
 const pdfjs=await import('pdfjs-dist');
 pdfjs.GlobalWorkerOptions.workerSrc='/api/pdf-worker?v='+pdfjs.version;
 const job=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),useWorkerFetch:false});
 try{
  const pdf=await job.promise;
  if(pdf.numPages>100)throw Error();
  const sources:Source[]=[];
  let length=0;
  for(let i=1;i<=pdf.numPages;i++){
   const page=await pdf.getPage(i);
   const text=await page.getTextContent();
   const body=text.items.map(item=>'str' in item?item.str:'').join(' ').trim();
   page.cleanup();
   length+=body.length;if(length>1500000)throw Error();
   if(body)sources.push({title:file.name+' · p. '+i,body});
  }
  if(!sources.length)throw Error();
  return sources;
 }finally{await job.destroy();}
}

export default function AssistantPanel({workspace,projects,active,planner}:{
 workspace:string;projects:Named[];active:Named[];planner:ComponentProps<typeof Planner>;
}){
 const lang=useLocale(),t=(fr:string,ar:string)=>lang==='ar'?ar:fr;
 const [mode,setMode]=useState<Mode>('create'),[project,setProject]=useState(''),[query,setQuery]=useState('');
 const [tasks,setTasks]=useState<Named[]>([]),[task,setTask]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [answer,setAnswer]=useState<Answer|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [talking,setTalking]=useState(false),[listening,setListening]=useState(false),[saved,setSaved]=useState(false);
 const [pages,setPages]=useState<Source[]>([]);
 const inFlight=useRef(false),upload=useRef<HTMLInputElement>(null);
 const locked=busy||talking||listening;
 const docs=mode==='documents',report=mode==='report';
 function reset(){
  setConfirmed(false);setSaved(false);setAnswer(null);setError('');
 }
 function change(next:Mode){
  if(next===mode||locked)return;
  reset();setProject('');setQuery('');setTasks([]);setTask('');setPages([]);setMode(next);
 }
 function edit(value:string){setQuery(value);setConfirmed(false);setSaved(false);}
 async function run(fn:()=>Promise<string>,failure?:string){
  if(inFlight.current)return '';
  inFlight.current=true;setBusy(true);setError('');
  try{return await fn();}
  catch{
   setAnswer(null);setConfirmed(false);
   setError(failure||t('Impossible de charger les données. Vérifiez votre connexion et l’espace sélectionné.','تعذر تحميل البيانات. تحقق من الاتصال ومساحة العمل.'));
   return '';
  }finally{setBusy(false);inFlight.current=false;}
 }
 async function post(action:string,params:object){
  const res=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action,workspace,lang,project,...params}),signal:AbortSignal.timeout(25000)});
  if(!res.ok)throw Error();
  return res.json();
 }
 function select(id:string){
  reset();setProject(id);setTask('');setTasks([]);
  if(report&&id)void run(async()=>{
   const data=await post('tasks',{project:id});
   setTasks(data.tasks);return '';
  });
 }
 function ask(input:string){
  edit(input);
  return run(async()=>{
   const result:Answer&{project?:string}=pages.length?
    {summary:t('Extraits du PDF local','مقتطفات من الملف المحلي'),...excerpt(pages,input)}:
    await post(mode,{query:input,previous:answer?.intent});
   if(result.project&&!project)setProject(result.project);
   setAnswer(result);return speak(result);
  });
 }
 function save(){
  if(!confirmed||!project||!task||!query.trim())return;
  void run(async()=>{
   const data=await post('report',{query,task,confirmed});
   if(!data.saved)throw Error();
   setSaved(true);setQuery('');setConfirmed(false);return '';
  },t('Enregistrement non confirmé. Vérifiez les comptes rendus avant de réessayer.','لم يتم تأكيد الحفظ. تحقق من التقارير قبل إعادة المحاولة.'));
 }
 const options=(items:Named[])=>{
  const counts=new Map<string,number>();
  for(const item of items)counts.set(item.name,(counts.get(item.name)??0)+1);
  return items.map(x=><option key={x.id} value={x.id}>{x.name}{counts.get(x.name)!>1?' · '+x.id.slice(0,8):''}</option>);
 };
 const inputLabel=report?t('Note de chantier','ملاحظة المشروع'):docs?t('Mots à rechercher','كلمات البحث'):t('Votre question','سؤالك');
 return <div className={'stack '+css.root}>
  <div className={css.tabs} role="group" aria-label={t('Assistant','المساعد')}>
   {tabs.map(([key,fr,ar])=><button type="button" key={key} aria-pressed={key===mode} disabled={locked} onClick={()=>change(key)}>{t(fr,ar)}</button>)}
  </div>
  <div hidden={mode!=='create'}><Planner {...planner} onLock={setBusy}/></div>
  {mode!=='create'&&<section className="rm-panel stack">
   <h2>{report?t('Ajouter une note à une tâche','إضافة ملاحظة لمهمة'):docs?t('Devis, réceptions et comptes rendus','عروض الأسعار ومحاضر الاستلام والتقارير'):t('Interroger mes chantiers','استعلام عن مشاريعي')}</h2>
   {docs&&<>
    <p className="muted">{t('Recherchez dans cet espace ou ouvrez un PDF texte sur cet appareil. Le fichier reste dans cet onglet. Limites de 12 Mo et 100 pages, sans reconnaissance de scans.','ابحث في مساحة العمل أو افتح ملف PDF نصيا محليا. الحد ١٢ ميغابايت و١٠٠ صفحة، دون التعرف على الصور.')}</p>
    <label>{t('PDF local','ملف PDF محلي')}<input type="file" accept="application/pdf,.pdf" ref={upload} disabled={locked} onChange={e=>{
     const file=e.target.files?.[0];reset();setPages([]);setQuery('');
     if(file)void run(async()=>{setPages(await extract(file));return '';},t('PDF illisible, protégé, trop volumineux ou sans texte.','تعذرت قراءة الملف أو لا يوجد نص.'));
    }}/></label>
    {!!pages.length&&<button type="button" className="secondary" disabled={locked} onClick={()=>{setPages([]);setQuery('');reset();if(upload.current)upload.current.value='';}}>{t('Fermer le PDF local','إغلاق الملف المحلي')}</button>}
   </>}
   {!pages.length&&<label>{t('Chantier à consulter','المشروع')}<select value={project} disabled={locked} onChange={e=>select(e.target.value)}>
    <option value="">{report?t('Choisir un chantier','اختر مشروعا'):t('Tous les chantiers','كل المشاريع')}</option>
    {options(docs?projects:active)}
   </select></label>}
   {report&&<label>{t('Tâche du chantier','مهمة المشروع')}<select value={task} disabled={locked||!tasks.length} onChange={e=>{reset();setTask(e.target.value);}}>
    <option value="">{project&&!tasks.length&&!busy?t('Aucune tâche','لا توجد مهمة'):t('Choisir une tâche','اختر مهمة')}</option>
    {options(tasks)}
   </select></label>}
   {mode==='ask'&&<div className={css.chips}>
    {examples.map(([fr,ar])=><button key={fr} type="button" disabled={locked} onClick={()=>ask(t(fr,ar))}>{t(fr,ar)}</button>)}
   </div>}
   <label>{inputLabel}<textarea rows={report?5:2} maxLength={report?4000:500} disabled={locked} value={query}
    placeholder={mode==='ask'?t('Qu’est-ce qui bloque le chantier ?','ما الذي يعطل المشروع؟'):''}
    onChange={e=>edit(e.target.value)}/></label>
   <Dictation key={mode} continuous={report} disabled={busy||talking} onListeningChange={setListening}
    onText={text=>{setConfirmed(false);setSaved(false);setQuery(old=>[old.trim(),text].filter(Boolean).join(' ').slice(0,report?4000:500));}}/>
   {mode==='ask'&&<Voice disabled={busy||listening} onActive={setTalking} ask={ask} read={answer?speak(answer):''}/>}
   {report?<>
    <Voice read={query} disabled={busy||listening} onActive={setTalking}/>
    <label className="check"><input type="checkbox" checked={confirmed} disabled={locked||!task||!query.trim()} onChange={e=>setConfirmed(e.target.checked)}/>{t('J’ai relu la note et vérifié la tâche.','راجعت الملاحظة والمهمة.')}</label>
    <button type="button" className="rm-primary" disabled={locked||!confirmed||!query.trim()} onClick={save}>{t('Enregistrer le compte rendu','حفظ التقرير')}</button>
    {saved&&<p className="notice" role="status">{t('Compte rendu enregistré.','تم حفظ التقرير.')}</p>}
   </>:<button type="button" className="rm-primary" disabled={locked||!docs&&!query.trim()} onClick={()=>ask(query)}>
    {busy?t('Recherche…','بحث…'):docs?t('Rechercher','ابحث'):t('Poser ma question','إرسال السؤال')}</button>}
   {error&&<p role="alert" className="notice error">{error}</p>}
   {answer&&<section className={css.results} aria-live="polite">
    <h3>{answer.summary}</h3>
    <p>{answer.items.length} / {answer.total} {t('résultat(s)','نتائج')}</p>
    {answer.items.map((x,i)=><article key={i}>
     <strong>{x.href?<a href={x.href}>{x.title}</a>:x.title}</strong><p>{x.body}</p>
    </article>)}
   </section>}
  </section>}
 </div>;
}
