import {fold,terms} from './assistant-query.ts';
import {asRecord,type Template} from './renov-ai-plan.ts';
import {type Named,type VoiceMode,voicePreview} from './voice-plan.ts';

type Catalog={projects:Named[];artisans:Named[];clients:Named[];templates:Template[]};
const includes=(text:string,value:string)=>!!value&&(' '+text+' ').includes(' '+value+' ');
export function mentioned(items:Named[],text:string){
 const q=fold(text);
 return items.filter(x=>includes(q,fold(x.name)));
}
function candidates(items:Named[],text:string,prefix:string,templates=false){
 const query=terms(text);
 const names=new Map<string,number>();
 for(const item of items){
  const name=fold(item.name);
  names.set(name,(names.get(name)??0)+1);
 }
 const matches=items.map(item=>{
  const name=fold(item.name);
  const score=(includes(fold(text),name)?100:0)+terms(name).filter(t=>t.length>=3&&query.includes(t)).length;
  return {item,score,unique:names.get(name)===1};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,12);
 return {
  data:matches.map(({item},i)=>({id:prefix+(i+1),name:item.name,...templates?{unit:(item as Template).unit}:{}})),
  resolve:(key:unknown)=>matches.find((x,i)=>key===prefix+(i+1)&&x.unique&&(templates||x.score>=100))?.item.id??null,
 };
}
const optional={type:['string','null']},number={type:['number','null']};
const object=(properties:Record<string,unknown>)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
export const format={type:'json_schema',json_schema:{name:'chantier',strict:true,schema:object({
 mode:{type:'string',enum:['existing','new','independent']},project:optional,preset:optional,
 draft:object({name:optional,address:optional,description:optional,client_id:optional,new_client_name:optional}),
 rows:{type:'array',items:object({title:{type:'string'},notes:optional,template_id:optional,quantity:number,
  generate:{type:'boolean'},artisan_id:optional,priority:{type:'string',enum:['low','normal','high','urgent']},
  start_date:optional,end_date:optional,hours:number,independent_start:optional,independent_end:optional})},
 warnings:{type:'array',items:{type:'string'}},
})}};
export function prepareDraft(description:string,c:Catalog,hint?:VoiceMode,projectHint=''){
 const p=candidates(c.projects,description,'P'),a=candidates(c.artisans,description,'A'),
       t=candidates(c.templates,description,'T',true),clients=candidates(c.clients,description,'C');
 const preview=(raw:unknown)=>voicePreview(raw,c.projects,c.artisans,c.clients,c.templates,hint,projectHint);
 return {
  data:{description,mode_hint:hint,project_selected:!!projectHint,projects:projectHint?[]:p.data,
   artisans:a.data,templates:t.data,clients:clients.data},
  decode(raw:unknown){
   const x=asRecord(raw),d=asRecord(x.draft);
   if(!Array.isArray(x.rows)||!Array.isArray(x.warnings)||!['new','existing','independent'].includes(String(x.mode)))throw Error('format');
   const warnings=x.warnings.slice(0,15);
   const resolve=(list:typeof p,value:unknown)=>{
    const id=list.resolve(value);
    if(value&&!id&&!warnings.includes('Sélection à vérifier.'))warnings.push('Sélection à vérifier.');
    return id;
   };
   const rows=x.rows.map(value=>{
    const row=asRecord(value);
    return {...row,artisan_id:resolve(a,row.artisan_id),template_id:resolve(t,row.template_id)};
   });
   const plan=preview({...x,rows,project:projectHint||resolve(p,x.project),
    draft:{...d,client_id:resolve(clients,d.client_id),new_client_name:d.client_id?null:d.new_client_name},warnings});
   if(!plan.plan.rows.length&&plan.plan.mode!=='new')throw Error('empty');
   return plan;
  },
  local(){
   const q=fold(description);
   const mode=hint??(/independante|personnel|rappel|مستقل|تذكير/.test(q)?'independent':
    /nouveau chantier|nouveau projet|creer un chantier|مشروع جديد|ورشة جديدة/.test(q)?'new':'existing');
   const hits=mentioned(c.projects,description);
   const preset=mode==='new'&&/complete?|standard|modele|كامل|نموذج/.test(q)&&!/[;\n]/.test(description)?
    [/salle de bain|حمام/,/cuisine|مطبخ/,/appartement|شقة/,/peinture|دهان/,/revetement|ارضية/,/climatisation|تكييف/]
     .map((pattern,i)=>pattern.test(q)?['bathroom','kitchen','apartment','paint','floor','ac'][i]:'').find(Boolean):undefined;
   const parts=description.split(/[\n;؛]+/).map(s=>s.trim()).filter(Boolean);
   const name=mode==='new'?parts.shift()?.replace(/^(?:cr[ée]er? (?:un )?)?(?:nouveau chantier|nouveau projet|chantier|مشروع جديد|ورشة جديدة)\s*[-:]?\s*/i,''):'';
   return preview({mode,preset,draft:{name,description:mode==='new'?description:''},project:hits.length===1?hits[0].id:'',
    warnings:['Brouillon local. Vérifiez les intitulés, les dates, les quantités et les affectations.'],
    rows:parts.map(title=>{
     const artisans=mentioned(c.artisans,title);
     return {title,artisan_id:artisans.length===1?artisans[0].id:null,priority:/urgent|عاجل/.test(fold(title))?'urgent':'normal'};
    })});
  },
 };
}
