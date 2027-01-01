export const horizons=['now','next','later'] as const;
export type Horizon=typeof horizons[number];
export type Priority='urgent'|'high'|'normal'|'low';
export type PlanningTask={id:string;projectId:string;projectName:string;title:string;priority:string;status:string;version:number;artisanId:string|null;artisanName:string;endDate:string|null;days:number|null};
export type Dependency={predecessor_id:string;successor_id:string};
export type Material={id:string;project_id:string;task_id:string|null;name:string;status:string};
export const horizonPriority:Record<Horizon,Priority>={now:'urgent',next:'high',later:'normal'};
const rank:Record<string,number>={urgent:0,high:1,normal:2,low:2};
export function operationalPlan(tasks:readonly PlanningTask[],dependencies:readonly Dependency[],materials:readonly Material[],today:string){
 const open=tasks.filter(t=>t.status!=='done');
 const byId=new Map(tasks.map(t=>[t.id,t]));
 const week=new Date(today+'T00:00:00Z');week.setUTCDate(week.getUTCDate()+7);
 const soon=week.toISOString().slice(0,10);
 const scores=new Map(open.map(t=>[t.id,Math.min(rank[t.priority]??2,t.endDate&&t.endDate<=today?0:t.status==='doing'||t.endDate&&t.endDate<=soon?1:2)]));
 // Propagate the urgency of an unfinished successor to its unfinished predecessors.
 for(let i=0;i<open.length;i++){let changed=false;for(const d of dependencies){const a=scores.get(d.predecessor_id),b=scores.get(d.successor_id);if(a!==undefined&&b!==undefined&&b<a){scores.set(d.predecessor_id,b);changed=true;}}if(!changed)break;}
 const rows=open.map(t=>{
  const predecessors=dependencies.filter(d=>d.successor_id===t.id&&byId.get(d.predecessor_id)?.status!=='done');
  const missing=materials.filter(m=>m.task_id===t.id&&m.project_id===t.projectId&&m.status!=='received');
  const unlocks=dependencies.filter(d=>d.predecessor_id===t.id&&scores.has(d.successor_id)).length;
  return {...t,horizon:horizons[scores.get(t.id)??2],blocked:predecessors.length>0,predecessors:predecessors.map(d=>byId.get(d.predecessor_id)?.title??''),missing,unlocks,overdue:Boolean(t.endDate&&t.endDate<=today),promoted:(scores.get(t.id)??2)<(rank[t.priority]??2)};
 }).sort((a,b)=>horizons.indexOf(a.horizon)-horizons.indexOf(b.horizon)||Number(a.blocked)-Number(b.blocked)||Number(b.overdue)-Number(a.overdue)||b.unlocks-a.unlocks||Number(b.status==='doing')-Number(a.status==='doing')||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
 const loads=new Map<string,{id:string;name:string;count:number;days:number;unknown:number}>();
 for(const t of rows){const id=t.artisanId??'';const x=loads.get(id)??{id,name:t.artisanName,count:0,days:0,unknown:0};x.count++;if(t.days===null)x.unknown++;else x.days+=t.days;loads.set(id,x);}
 return {rows,loads:Array.from(loads.values()).sort((a,b)=>b.days-a.days||b.count-a.count||a.name.localeCompare(b.name))};
}
