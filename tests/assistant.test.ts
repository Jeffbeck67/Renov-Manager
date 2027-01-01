import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,excerpt,fold,place,stockTerms} from '../lib/assistant-query.ts';
import {format,prepareDraft} from '../lib/draft-assistant.ts';
import {allRows,collectPages,inBatches} from '../lib/paged.ts';
import {makeSignedReceptionPdf} from '../lib/reception-pdf.ts';
import {PDFDocument} from 'pdf-lib';
const cases={
 priority:['Quelles priorités ?','Par quoi commencer ?','Les tâches urgentes','Que faire maintenant ?','ما هي الأولويات؟','المهام العاجلة','بماذا أبدأ؟','أهم المهام'],
 blocked:['Les blocages','Qui bloque la suite ?','Quelles dépendances ?','Qu’est-ce qui empêche le chantier ?','ما هي العوائق؟','ما الذي يعطل المشروع؟','المهام المعطلة','العقبات'],
 workload:['Charge prévue','Qui fait quoi ?','Combien d’heures ?','Répartition par artisan','عبء العمل','فريق العمل','من هم العمال؟','ساعات العمل'],
 supply:['À commander et à livrer','Fournitures','Que manque-t-il ?','Matériel à acheter','المواد المطلوبة','ماذا نحتاج للشراء؟','المواد الناقصة','طلبات التسليم'],
 late:['Échéances dépassées','Chantiers en retard','Retards','متأخر','التأخير','المهام المتأخرة'],
 progress:['Quel avancement ?','Tâches terminées','Bilan','État du chantier','ما هي حالة المشروع؟','التقدم','نسبة الإنجاز','وضع المشروع'],
 today:['Et aujourd’hui ?','Aujourd’hui','مهام اليوم','اليوم'],
 tomorrow:['Et demain ?','Demain matin','غداً','مهام غدا'],
 stock:['Camion','Protection du chantier','Rue de Hapsheim','Inventaire du garage 2','الشاحنة','المخزون'],
};
for(const [key,examples] of Object.entries(cases)){
 for(const query of examples)test('Intention · '+query,()=>assert.equal(classify(query),key));
}
test('Lieu, variantes, chiffres et recherche sans accents',()=>{
 for(const [query,key] of [['garage numéro trois','garage3'],['Garage 1','garage1'],['المرآب ٢','garage2'],['Habsheim','hapsheim'],['Protection des sols','protection']]){
  assert.equal(place(fold(query)),key);
 }
 assert.equal(place('garage 13'),undefined);
 assert.deepEqual(stockTerms(fold('Qu’y a-t-il dans le camion ?')),[]);
 assert.equal(classify('Et sur le chantier Nord ?','blocked'),'blocked');
 assert.equal(classify('Efface le dossier'),undefined);
 assert.equal(excerpt([{title:'Garage 3',body:'Bâches'}],'bache').total,1);
 const result=excerpt(Array(25).fill({title:'Devis',body:'x'.repeat(380)+' Réparation fenêtre'}),'fenêtre');
 assert.equal(result.items.length,12);assert.equal(result.total,25);assert.match(result.items[0].body,/fenêtre/);
});
const id=(n:number)=>'f15e450b-7ef0-4fc4-b898-'+String(n).padStart(12,'0');
const catalog={projects:[{id:id(1),name:'Jardin'},{id:id(2),name:'Salon'}],
 artisans:[{id:id(3),name:'Samir'},{id:id(4),name:'Samir'}],clients:[{id:id(5),name:'Albert'}],
 templates:[{id:id(6),name:'Peinture',version:2}]};
test('Références temporaires, homonymes et schéma strict',()=>{
 const provider=prepareDraft('Peinture Salon avec Samir',catalog);
 assert.equal(format.json_schema.strict,true);
 const input=JSON.stringify(provider.data);
 assert.doesNotMatch(input,/f15e450b|Albert|Jardin/);
 assert.equal(provider.data.projects.length,1);
 const raw={mode:'existing',project:'P1',draft:{},rows:[{title:'Peinture',template_id:'T1',artisan_id:'A1',quantity:2}],warnings:[]};
 const {plan,warnings}=provider.decode(raw);
 assert.equal(plan.project,id(2));assert.equal(plan.rows[0].artisan_id,'');assert.ok(warnings.length);
 assert.equal(plan.rows[0].version,2);
 assert.equal(provider.decode({...raw,project:id(1)}).plan.project,'');
 assert.equal(prepareDraft('Salon',catalog,'existing',id(1)).decode(raw).plan.project,id(1));
 assert.throws(()=>provider.decode({rows:[]}));
});
test('Brouillons français et arabe sans date inventée et sans sélection implicite',()=>{
 const a=prepareDraft('Nouveau chantier cuisine complète',catalog).local();
 assert.equal(a.plan.mode,'new');assert.ok(a.plan.rows.length>1);
 const b=prepareDraft('مهمة مستقلة لشراء الأدوات',catalog).local();
 assert.equal(b.plan.mode,'independent');assert.equal(b.plan.rows[0].independent_start,'');
 const c=prepareDraft('Jardin et Salon',catalog).local();
 assert.equal(c.plan.project,'');assert.equal(c.plan.rows[0].start_date,'');assert.equal(c.plan.rows[0].hours,null);
 const d=prepareDraft('Travaux;Réparer le mur;Peindre',catalog,'new').local();
 assert.equal(d.plan.draft.name,'Travaux');assert.equal(d.plan.rows.length,2);
});
test('Lecture complète au-delà de 1000 lignes, lot borné et erreur visible',async()=>{
 const values=Array.from({length:1200},(_,i)=>String(i));
 assert.deepEqual((await allRows({range:async(a,b)=>({data:values.slice(a,b+1),error:null})})).data,values);
 const partial=await collectPages<number>(async start=>start?{data:null,error:{message:'erreur'}}:{data:[1],error:null},1);
 assert.equal(partial.data,null);assert.equal(partial.error?.message,'erreur');
 const batches=await inBatches([...values,'2'],async ids=>{assert.ok(ids.length<=75);return {data:ids,error:null};});
 assert.deepEqual(batches.data,values);
});
test('PV en arabe avec police intégrée et plusieurs pages',async()=>{
 const bytes=await makeSignedReceptionPdf({
  reception_id:id(6),signed_at:'2027-01-01T10:30:00Z',outcome:'reserved',content_hash:'a'.repeat(64),
  signatory_client:'محمد سالم',signatory_manager:'Marie',client_signature:[[[0,0],[1,1]]],manager_signature:[[[1,0],[0,1]]],
  snapshot:{reception_id:id(6),workspace_id:id(1),project_id:id(2),date:'2027-01-01',
   project:'تجديد المطبخ',company:'Entreprise fictive',company_details:'',address:null,client:null,client_address:null,
   notes:'الباب يحتاج إلى إصلاح 12 متر\n'.repeat(40),reserves:[]},
 });
 const pdf=await PDFDocument.load(bytes);
 assert.ok(pdf.getPageCount()>1);
 assert.ok(pdf.context.enumerateIndirectObjects().some(([,object])=>object.toString().includes('/NotoSansArabic')));
});
