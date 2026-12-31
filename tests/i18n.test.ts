import test from 'node:test';import assert from 'node:assert/strict';import {normalizeLocale,translate,messages} from '../lib/i18n.ts';
test('locale fallback',()=>{assert.equal(normalizeLocale('ar'),'ar');assert.equal(normalizeLocale('en'),'fr');});
test('French stays unchanged',()=>assert.equal(translate('fr','Tâches'),'Tâches'));
test('Arabic interface labels',()=>{for(const s of ['Tâches','Chantiers','Connexion','Terminer la tâche','Valider les travaux','Nouveau client'])assert.match(translate('ar',s),/[\u0600-\u06ff]/);});
test('untranslated content preserved',()=>assert.equal(translate('ar','Nom personnel inconnu'),'Nom personnel inconnu'));
test('dictionary entries nonempty',()=>assert.ok(Object.values(messages).every(v=>v.trim().length>0)));
