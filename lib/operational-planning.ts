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
 // Index once. Unknown predecessors still block a task, but cannot receive a score.
 const blockers = new Map<string, string[]>();
 const unlocked = new Map<string, number>();
 const supplies = new Map<string, Material[]>();
 for (const {predecessor_id: parent, successor_id: child} of dependencies) {
  if (!scores.has(child) || byId.get(parent)?.status === 'done') continue;
  const ids = blockers.get(child) ?? [];
  ids.push(parent);
  blockers.set(child, ids);
  unlocked.set(parent, (unlocked.get(parent) ?? 0) + 1);
 }
 for (const m of materials) {
  if (m.task_id === null || m.status === 'received' || byId.get(m.task_id)?.projectId !== m.project_id) continue;
  const items = supplies.get(m.task_id) ?? [];
  items.push(m);
  supplies.set(m.task_id, items);
 }
 // Each score can only improve twice. No recursion, even for long chains or cycles.
 const queue = open.filter(t => scores.get(t.id)! < 2).map(t => t.id);
 for (let i = 0; i < queue.length; i++) {
  const child = queue[i], score = scores.get(child)!;
  for (const parent of blockers.get(child) ?? []) {
   const previous = scores.get(parent);
   if (previous === undefined || previous <= score) continue;
   scores.set(parent, score);
   queue.push(parent);
  }
 }
 const rows=open.map(t=>{
  const predecessors=(blockers.get(t.id) ?? []).map(id=>byId.get(id)?.title??'');
  const missing=supplies.get(t.id) ?? [];
  const unlocks=unlocked.get(t.id) ?? 0;
  return {...t,horizon:horizons[scores.get(t.id)??2],blocked:predecessors.length>0,predecessors,missing,unlocks,overdue:Boolean(t.endDate&&t.endDate<=today),promoted:(scores.get(t.id)??2)<(rank[t.priority]??2)};
 }).sort((a,b)=>horizons.indexOf(a.horizon)-horizons.indexOf(b.horizon)||Number(a.blocked)-Number(b.blocked)||Number(b.overdue)-Number(a.overdue)||b.unlocks-a.unlocks||Number(b.status==='doing')-Number(a.status==='doing')||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
 const loads=new Map<string,{id:string;name:string;count:number;days:number;unknown:number}>();
 for(const t of rows){const id=t.artisanId??'';const x=loads.get(id)??{id,name:t.artisanName,count:0,days:0,unknown:0};x.count++;if(t.days===null)x.unknown++;else x.days+=t.days;loads.set(id,x);}
 return {rows,loads:Array.from(loads.values()).sort((a,b)=>b.days-a.days||b.count-a.count||a.name.localeCompare(b.name))};
}
