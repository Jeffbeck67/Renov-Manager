import test from 'node:test';import assert from 'node:assert/strict';import {voicePreview,validVoicePlan,blankRow} from '../lib/voice-plan.ts';
const p='00000000-0000-4000-8000-000000000001',a='00000000-0000-4000-8000-000000000002';
test('voice resolves only authorized ids and preserves explicit task details',()=>{const {plan}=voicePreview({mode:'existing',project:p,rows:[{title:'Peinture',artisan_id:a,hours:16,start_date:'2027-01-04',priority:'high'}]},[{id:p,name:'Véronique'}],[{id:a,name:'Abu Salim'}],[],[]);assert.ok(validVoicePlan(plan));assert.equal(plan.rows[0].artisan_id,a);assert.equal(plan.rows[0].hours,16);});
test('unknown project is not guessed',()=>{const {plan}=voicePreview({mode:'existing',project:a,rows:[{title:'Peinture'}]},[{id:p,name:'Véronique'}],[],[],[]);assert.equal(plan.project,'');assert.equal(validVoicePlan(plan),false);});
test('bathroom preset uses four existing macro tasks',()=>{const {plan}=voicePreview({mode:'new',preset:'bathroom',draft:{name:'Salle de bain'}},[],[],[],[]);assert.equal(plan.rows.length,4);assert.ok(validVoicePlan(plan));});
test('independent task without invented time',()=>{const {plan}=voicePreview({mode:'independent',rows:[{title:'Acheter du matériel'}]},[],[],[],[]);assert.equal(plan.rows[0].independent_start,'');assert.ok(validVoicePlan(plan));});
test('an explicit project wins over a conflicting AI suggestion',()=>{
 const result=voicePreview({project:a,rows:[{title:'Enduit'}]},[{id:p,name:'A'},{id:a,name:'B'}],[],[],[],'existing',p);
 assert.equal(result.plan.project,p);
 assert.ok(result.warnings.some(w=>w.includes('destination')));
});
test('an unavailable explicit project is never silently replaced',()=>{
 const {plan}=voicePreview({project:a,rows:[{title:'Enduit'}]},[{id:a,name:'B'}],[],[],[],'existing',p);
 assert.equal(plan.project,''); assert.equal(validVoicePlan(plan),false);
});
test('invalid dates, unknown quantity and omitted tasks are disclosed',()=>{
 const {warnings}=voicePreview({project:p,rows:[{title:'Enduit',end_date:'2027-04-31',quantity:3},{}]},[{id:p,name:'A'}],[],[],[]);
 assert.equal(warnings.length,3);
});
test('partial independent time is reported without guessing the end',()=>{
 const {plan,warnings}=voicePreview({mode:'independent',rows:[{title:'Courses',independent_start:'2027-01-10T10:15'}]},[],[],[],[]);
 assert.equal(warnings.length,1);assert.equal(plan.rows[0].independent_end,'');
});
