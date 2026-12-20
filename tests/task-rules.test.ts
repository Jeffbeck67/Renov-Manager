import {test} from 'node:test';
import assert from 'node:assert/strict';
import {managerTaskTransition, operationalTasks, readProjectPlan, taskDates, taskFields, typedTaskFields} from '../lib/task-rules.ts';
import {projectPlanPayload, projectPresets} from '../lib/project-presets.ts';

const fields = (data:Record<string,string>) => (name:string) => data[name] ?? '';
test('a validated task requires explicit reopening and loses its validation when reopened',()=>{
 const task = {version:4,status:'done',validated_at:'2026-12-19T13:00:00Z'};
 assert.throws(()=>managerTaskTransition(task,'doing',4,false), /Confirmez/);
 assert.deepEqual(managerTaskTransition(task,'doing',4,true),{status:'doing',validated_at:null,validated_by:null});
 assert.deepEqual(managerTaskTransition(task,'done',4,false),{status:'done'});
 assert.throws(()=>managerTaskTransition(task,'todo',3,true),/a été modifiée/);
 assert.throws(()=>managerTaskTransition(task,'invalid',4,true),/Statut/);
});
test('task dates are valid calendar dates with an ordered or open range',()=>{
 assert.deepEqual(taskDates(fields({start_date:'2028-02-29',end_date:'2028-02-29'})),{start_date:'2028-02-29',end_date:'2028-02-29'});
 assert.deepEqual(taskDates(fields({start_date:'2026-12-19'})),{start_date:'2026-12-19',end_date:null});
 assert.throws(()=>taskDates(fields({start_date:'2026-02-29'})),/Date/);
 assert.throws(()=>taskDates(fields({start_date:'2026-12-20',end_date:'2026-12-19'})),/postérieure/);
});
test('shared task fields preserve estimates and reject invalid limits',()=>{
 assert.deepEqual(taskFields(fields({name:'Salle de bain',labour_hours:'1.2345',crew_size:'3',wait_hours:'0.25'})),{
  title:'Salle de bain',priority:'normal',start_date:null,end_date:null,artisan_id:null,description:null,estimated_minutes:74.07,crew_size:3,wait_hours:.25});
 for(const [field,value] of [['labour_hours','0'],['labour_hours','Infinity'],['labour_hours','999999'],
  ['crew_size','1.5'],['crew_size','0'],['crew_size','101'],['wait_hours','-1'],['wait_hours','NaN'],['priority','none']])
  assert.throws(()=>taskFields(fields({name:'Tâche',[field]:value})));
 assert.throws(()=>typedTaskFields(fields({template_version:'1',work_quantity:'0'})));
 assert.deepEqual(typedTaskFields(fields({template_version:'1',work_quantity:'.001'})),{p_template_version:1,p_quantity:.001});
});
test('all macro-task presets round-trip as plain tasks without changing their order',()=>{
 for(const project of projectPresets){
  const payload=projectPlanPayload(project.steps.map(step=>({...step,selected:true})));
  assert.deepEqual(readProjectPlan(JSON.stringify(payload)),payload);
 }
 const clean={title:'  Dépose  ',description:'Description',template_id:null,version:null,quantity:null,generate:false};
 assert.equal(readProjectPlan(JSON.stringify([clean]))[0].title,'Dépose');
 for(const bad of [{...clean,title:'   '},{...clean,title:'a'.repeat(251)},{...clean,generate:true},null,1,[]])
  assert.throws(()=>readProjectPlan(JSON.stringify([bad])),/Liste de tâches invalide/);
 assert.throws(()=>readProjectPlan('{"tasks":[]}'),/Liste de tâches invalide/);
});
test('operational counters exclude archived and closed projects while keeping active projects',()=>{
 const projects=[{id:'a',status:'archived'},{id:'b',status:'in_progress'},{id:'c',status:'closed'},{id:'d',status:'preparation'}];
 const tasks=projects.map(p=>({project_id:p.id}));
 assert.deepEqual(operationalTasks(tasks,projects),[{project_id:'b'},{project_id:'d'}]);
});
