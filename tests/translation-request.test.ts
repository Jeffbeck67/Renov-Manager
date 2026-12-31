import test from 'node:test';import assert from 'node:assert/strict';import {parseTranslationRequest,translationSource} from '../lib/translation-request.ts';
const id='9f07e3ea-84a8-48b4-9b52-2f2962865641';
test('only French and Arabic translation targets',()=>{assert.equal(parseTranslationRequest({task:id,target:'en'}),null);assert.equal(parseTranslationRequest({task:id,target:'ar'})?.target,'ar');});
test('invalid task and report rejected',()=>{assert.equal(parseTranslationRequest({task:'invalid',target:'fr'}),null);assert.equal(parseTranslationRequest({task:id,report:'invalid',target:'fr'}),null);});
test('source includes procedure without extra workspace data',()=>assert.equal(translationSource({title:'Peinture',description:'2 couches',technical_snapshot:{tools:['Rouleau'],steps:[{text:'Préparer'}],checks:['Finition']}}),'Peinture\n2 couches\nRouleau\nPréparer\nFinition'));
