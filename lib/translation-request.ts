const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export function parseTranslationRequest(value:unknown):{task:string;report?:string;target:'fr'|'ar'}|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const r=value as Record<string,unknown>;
 if(typeof r.task!=='string'||!uuid.test(r.task)||(r.target!=='fr'&&r.target!=='ar')||(r.report!==undefined&&(typeof r.report!=='string'||!uuid.test(r.report))))return null;
 return {task:r.task,target:r.target,...(typeof r.report==='string'?{report:r.report}:{})};
}
export function translationSource(task:{title:string;description?:string|null;technical_snapshot?:unknown}){
 const raw=task.technical_snapshot;const t=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
 const strings=(x:unknown)=>Array.isArray(x)?x.filter((v):v is string=>typeof v==='string'):[];
 const steps=Array.isArray(t.steps)?t.steps.flatMap(x=>x&&typeof x==='object'&&typeof x.text==='string'?[x.text]:[]):[];
 return [task.title,task.description||'',...strings(t.tools),...steps,...strings(t.checks)].filter(Boolean).join('\n');
}
