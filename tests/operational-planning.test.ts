import {test} from 'node:test';
import assert from 'node:assert/strict';
import {operationalPlan,type PlanningTask} from '../lib/operational-planning.ts';
const t=(id:string,extra:Partial<PlanningTask>={}):PlanningTask=>({id,title:id,projectId:'p',projectName:'Projet',priority:'normal',status:'todo',version:1,artisanId:null,artisanName:'',endDate:null,days:null,...extra});
test('horizons work without dates and promote known deadlines and ongoing work',()=>{
 const plan=operationalPlan([t('urgent',{priority:'urgent'}),t('high',{priority:'high'}),t('normal'),t('low',{priority:'low'}),t('late',{endDate:'2026-12-31'}),t('soon',{endDate:'2027-01-06'}),t('doing',{status:'doing'}),t('done',{status:'done',priority:'urgent'})],[],[],'2027-01-01');
 assert.deepEqual(Object.fromEntries(plan.rows.map(t=>[t.id,t.horizon])),{urgent:'now',late:'now',high:'next',soon:'next',doing:'next',normal:'later',low:'later'});
});
test('urgency propagates through a dependency chain, but completed predecessors do not block',()=>{
 const plan=operationalPlan([t('a'),t('b'),t('c',{priority:'urgent'}),t('d',{status:'done'})],[{predecessor_id:'b',successor_id:'c'},{predecessor_id:'a',successor_id:'b'},{predecessor_id:'d',successor_id:'a'}],[],'2027-01-01');
 assert.equal(plan.rows.find(x=>x.id==='a')?.horizon,'now');assert.equal(plan.rows.find(x=>x.id==='a')?.blocked,false);assert.equal(plan.rows.find(x=>x.id==='c')?.blocked,true);
});
test('only task-linked missing materials are flagged and unknown durations remain unknown',()=>{
 const plan=operationalPlan([t('a',{days:2,artisanId:'x',artisanName:'X'}),t('b',{artisanId:'x',artisanName:'X'})],[],[{id:'1',project_id:'p',task_id:'a',name:'Tile',status:'ordered'},{id:'2',project_id:'p',task_id:null,name:'General',status:'needed'},{id:'3',project_id:'p',task_id:'a',name:'Paint',status:'received'}],'2027-01-01');
 assert.equal(plan.rows.find(x=>x.id==='a')?.missing.length,1);assert.deepEqual(plan.loads,[{id:'x',name:'X',count:2,days:2,unknown:1}]);
});
test('reverse propagation through a cycle, missing predecessors and unrelated supplies',()=>{
 const tasks=[t('a'),t('b',{priority:'high'}),t('c',{priority:'urgent'}),t('d',{status:'done'})];
 const edges=[['a','b'],['b','a'],['b','c'],['absent','c'],['b','d']]
  .map(([predecessor_id,successor_id])=>({predecessor_id,successor_id}));
 const plan=operationalPlan(tasks,edges,[{id:'x',project_id:'other',task_id:'a',name:'Tile',status:'ordered'}],'2027-01-01');
 assert.ok(plan.rows.every(r=>r.horizon==='now' && !r.missing.length));
 assert.equal(plan.rows.find(x=>x.id==='b')?.unlocks,2);
 assert.deepEqual(plan.rows.find(x=>x.id==='c')?.predecessors,['b','']);
});
test('a closed or archived project does not belong in the active planning',async()=>{
 const {operationalTasks}=await import('../lib/task-rules.ts');
 const projects=['closed','archived','preparation','in_progress'].map(status=>({id:status,status}));
 assert.deepEqual(operationalTasks(projects.map(p=>({project_id:p.id})),projects).map(t=>t.project_id),['preparation','in_progress']);
});
