import {asRecord,clipped,isProjectId,maxRows,type Template} from './renov-ai-plan.ts';
import {projectPresets} from './project-presets.ts';
import {taskDates} from './task-rules.ts';
import {taskPlan} from './independent-task-plan.ts';
export type VoiceMode='new'|'existing'|'independent';
export type Named={id:string;name:string};
export type VoiceRow={title:string;notes:string;template_id:string|null;version:number|null;quantity:number|null;generate:boolean;artisan_id:string;priority:string;start_date:string;end_date:string;hours:number|null;independent_start:string;independent_end:string};
export type VoicePlan={mode:VoiceMode;project:string;draft:{name:string;address:string;description:string;client_id:string;new_client_name:string};rows:VoiceRow[]};
export const blankRow:VoiceRow={title:'',notes:'',template_id:null,version:null,quantity:null,generate:false,artisan_id:'',priority:'normal',start_date:'',end_date:'',hours:null,independent_start:'',independent_end:''};
export const blankPlan:VoicePlan={mode:'existing',project:'',draft:{name:'',address:'',description:'',client_id:'',new_client_name:''},rows:[]};
export const modes=['existing','new','independent'] as const;
const id=(v:unknown,items:Named[])=>typeof v==='string'&&items.some(x=>x.id===v)?v:'';
const num=(v:unknown,max:number,min=.001)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?Math.round(v*1000)/1000:null;
const date=(v:unknown)=>{if(typeof v!=='string')return '';try{return taskDates(k=>k==='start_date'?v:'').start_date||'';}catch{return '';}};
export function voicePreview(raw:unknown,projects:Named[],artisans:Named[],clients:Named[],templates:Template[],hint?:VoiceMode,projectHint=''){
 const data=asRecord(raw);const mode=hint??(modes.includes(data.mode as VoiceMode)?data.mode as VoiceMode:'existing');
 const warnings=Array.isArray(data.warnings)?data.warnings.map(x=>clipped(x,500)).filter(Boolean).slice(0,20):[];
 const draft=asRecord(data.draft);
 const project=mode==='existing'?id(projectHint||data.project,projects):'';
 if(mode==='existing'&&projectHint&&data.project&&data.project!==projectHint)
   warnings.push('La proposition de l’IA diffère du chantier choisi. Vérifiez la destination.');
 if(mode==='existing'&&!project)warnings.push('Choisissez le chantier avant de confirmer.');
 const client=id(draft.client_id,clients);const plan:VoicePlan={mode,project,draft:{name:clipped(draft.name,250),address:clipped(draft.address,500),description:clipped(draft.description,2000),client_id:client,new_client_name:client?'':clipped(draft.new_client_name,200)},rows:[]};
 const preset=mode==='new'?projectPresets.find(p=>p.id===data.preset):undefined;
 const candidates=preset?preset.steps.map(s=>({title:s.title,notes:'Phase : '+s.phase+'\n'+s.description})):Array.isArray(data.rows)?data.rows.slice(0,maxRows):[];
 let datesLost=false, quantityLost=false;
 for(const candidate of candidates){const r=asRecord(candidate),t=mode==='independent'?undefined:templates.find(x=>x.id===r.template_id);
 const title=clipped(r.title,mode==='independent'?200:250)||t?.name||'';if(!title)continue;
 const q=t?num(r.quantity,1000000):null;
 if(mode!=='independent'&&((r.template_id&&!t)||(r.quantity!=null&&q===null)))quantityLost=true;
 let artisan=id(r.artisan_id,artisans);if(r.artisan_id&&!artisan)warnings.push('Artisan à confirmer : '+title);
 const start=date(r.start_date),end=date(r.end_date);
 const independent=taskPlan(clipped(r.independent_start,16),'end','',clipped(r.independent_end,16));
 if(mode==='independent' ? !independent : ((r.start_date&&!start)||(r.end_date&&!end)||(start&&end&&end<start)))datesLost=true;
 plan.rows.push({...blankRow,title,notes:mode==='independent'?'':clipped(r.notes,1000),template_id:t?.id??null,version:t?.version??null,quantity:q,generate:!!t&&q!==null&&r.generate===true,artisan_id:artisan,priority:['low','normal','high','urgent'].includes(String(r.priority))?String(r.priority):'normal',start_date:mode==='independent'?'':start,end_date:mode==='independent'||(start&&end&&end<start)?'':end,hours:mode==='independent'?null:num(r.hours,100000),independent_start:mode==='independent'?(independent?.start||''):'',independent_end:mode==='independent'?(independent?.end||''):''});
 }
 if(datesLost)warnings.push('Certaines dates ou heures sont invalides ou incomplètes. Vérifiez le planning.');
 if(quantityLost)warnings.push('Modèle ou quantité non reconnu. Vérifiez les tâches et le matériel.');
 if(!preset&&Array.isArray(data.rows)&&plan.rows.length!==data.rows.length)
   warnings.push('Des tâches ont été écartées. Vérifiez les intitulés et la limite de 50 tâches.');
 return {plan,warnings};
}
export function validVoicePlan(v:unknown):v is VoicePlan {
 const p=asRecord(v),d=asRecord(p.draft);if(!modes.includes(p.mode as VoiceMode)||typeof p.project!=='string'||!Array.isArray(p.rows)||p.rows.length>maxRows||(p.mode!=='new'&&!p.rows.length)||(p.mode==='existing'&&!isProjectId(p.project)))return false;
 if(p.mode==='new'&&(typeof d.name!=='string'||!d.name.trim()||d.name.length>250||typeof d.address!=='string'||d.address.length>500||typeof d.description!=='string'||d.description.length>2000||typeof d.new_client_name!=='string'||d.new_client_name.length>200||typeof d.client_id!=='string'||(d.client_id!==''&&!isProjectId(d.client_id))||(d.client_id&&d.new_client_name)))return false;
 return p.rows.every(x=>{const r=asRecord(x);if(typeof r.title!=='string'||!r.title.trim()||r.title.length>(p.mode==='independent'?200:250)||typeof r.notes!=='string'||r.notes.length>1000||typeof r.artisan_id!=='string'||(r.artisan_id&&!isProjectId(r.artisan_id)))return false;
 if(p.mode==='independent')return typeof r.independent_start==='string'&&typeof r.independent_end==='string'&&!!taskPlan(r.independent_start,'end','',r.independent_end);
 if(typeof r.start_date!=='string'||typeof r.end_date!=='string'||typeof r.generate!=='boolean'||!['low','normal','high','urgent'].includes(String(r.priority)))return false;
 try{taskDates(k=>String(r[k]??''));}catch{return false;}
 if(r.hours!==null&&num(r.hours,100000)===null)return false;
 if(r.template_id===null)return r.version===null&&r.quantity===null&&!r.generate;
 return isProjectId(r.template_id)&&Number.isSafeInteger(r.version)&&Number(r.version)>0&&(r.quantity===null?!r.generate:num(r.quantity,1000000)===r.quantity);
 });
}
