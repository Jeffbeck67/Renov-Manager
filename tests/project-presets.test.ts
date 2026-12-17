import test from 'node:test';
import assert from 'node:assert/strict';
import { projectPresets, projectPlanPayload } from '../lib/project-presets.ts';

test('six chantier models retain their IDs and propose three to six main tasks', () => {
 assert.deepEqual(projectPresets.map(p=>p.id),['bathroom','kitchen','apartment','paint','floor','ac']);
 for (const p of projectPresets) {
   assert.equal(p.steps[0].phase,'Préparation');
   assert.ok(p.steps.length>=3&&p.steps.length<=6);
   assert.equal(p.steps.length,new Set(p.steps.map(s=>s.title)).size);
   assert.ok(p.steps.every(s=>s.description.trim()));
 }
});

test('bathroom proposes exactly preparation, tiling and plaster, plumbing and electricity',()=>{
 const p=projectPresets.find(p=>p.id==='bathroom')!;
 assert.deepEqual(p.steps.map(s=>s.title),['Préparation du chantier','Carrelage et plâtre','Plomberie sanitaire','Électricité']);
 assert.match(p.steps[0].description,/déposer.*démolition.*évacuer/);
 assert.match(p.steps[1].description,/cloisons.*zones humides.*carrelage/);
});

test('creation sends one row per selected main task and never invents quantities or materials',()=>{
 const model=projectPresets[0];
 const payload=projectPlanPayload(model.steps.map((row,i)=>({...row,selected:i!==1,customTitle:i===0?'  Préparation et protection  ':undefined})));
 assert.equal(payload.length,3);
 assert.equal(payload[0].title,'Préparation et protection');
 assert.match(payload[0].description,/déposer les sanitaires/);
 for(const row of payload){
  assert.equal(row.template_id,null);
  assert.equal(row.version,null);
  assert.equal(row.quantity,null);
  assert.equal(row.generate,false);
 }
});
