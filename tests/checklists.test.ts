import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lists,isList,validChange,protections} from '../lib/checklists.ts';
import {translate} from '../lib/i18n.ts';
const item={id:'00000000-0000-4000-8000-000000000001',version:1};
test('six separate lists with localized labels and protection suggestions',()=>{
 assert.deepEqual(lists.map(([key])=>key),['protection','truck','hapsheim','garage1','garage2','garage3']);
 assert.equal(isList('garage4'),false);
 for(const title of [...lists.map(([,title])=>title),...protections]) assert.notEqual(translate('ar',title),title);
});
test('non-empty item, optional quantity and bounded inputs',()=>{
 assert.ok(validChange({kind:'add',label:'Perceuse',quantity:''}));
 assert.ok(validChange({...item,kind:'edit',label:'Film',quantity:'2 rouleaux'}));
 for(const label of ['  ','x'.repeat(121),null]) assert.equal(validChange({kind:'add',label,quantity:''}),false);
 assert.equal(validChange({kind:'edit',label:'x',quantity:''}),false);
 assert.equal(validChange({kind:'add',label:'x',quantity:'a'.repeat(41)}),false);
});
test('mutations require a version and deletion requires confirmation',()=>{
 assert.ok(validChange({...item,kind:'check',checked:false}));
 assert.equal(validChange({...item,kind:'check',checked:'yes'}),false);
 assert.equal(validChange({...item,kind:'check',version:0,checked:true}),false);
 assert.equal(validChange({...item,kind:'remove'}),false);
 assert.ok(validChange({...item,kind:'remove',confirmed:true}));
});
