import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { printReceiptDate, receiptSignature, type SignedReceipt } from '../lib/reception.ts';
import { makeDraftReceptionPdf, makeSignedReceptionPdf } from '../lib/reception-pdf.ts';

test('rejects empty or malformed signing strokes',()=>{
 for(const bad of ['[]','[[[0,0]]]','[[[0,0],[0,0]]]','[[[0,-1],[0.2,0.2]]]','[[[0,"0"],[1,1]]]','[null]']){
  assert.equal(receiptSignature(bad),null);
 }
 const strokes=[[[.1,.2],[.4,.7]]];
 assert.deepEqual(receiptSignature(JSON.stringify(strokes)),strokes);
 assert.equal(printReceiptDate('2026-12-17'),'17/12/2026');
});

test('generates a valid and reproducible PDF from the signed snapshot',async()=>{
 const record:SignedReceipt={
  reception_id:'abc',signed_at:'2026-12-17T10:00:00Z',outcome:'reserved',content_hash:'a'.repeat(64),signatory_client:'Élodie Noël',signatory_manager:'Léa Dumas',
  client_signature:[[[.1,.2],[.4,.7]]],manager_signature:[[[.1,.1],[.3,.7]]],
  snapshot:{reception_id:'abc',workspace_id:'w',project_id:'p',date:'2026-12-17',project:'Salle de bain',address:'Rue du Château',client:'Élodie Noël',client_address:null,company:'Bâtiment',company_details:'Mulhouse',notes:'Notes et réserves 🔧\nRelues.',reserves:[{title:'Joint à refaire',description:null,resolved_at:null,due_date:'2026-12-20'}]}
 };
 const a=await makeSignedReceptionPdf(record),b=await makeSignedReceptionPdf(record);
 assert.equal(new TextDecoder().decode(a.slice(0,5)),'%PDF-');
 assert.deepEqual(a,b);
 assert.equal((await PDFDocument.load(a)).getPageCount(),1);
 assert.equal((await PDFDocument.load(a)).getTitle(),'Procès-verbal de réception signé');
});

test('le nouveau PV distingue le brouillon, le refus et le document signé sur plusieurs pages',async()=>{
 const snapshot={reception_id:'ef12',workspace_id:'w',project_id:'p',date:'2027-01-01',project:'Visite',address:null,
  client:'Client exemple',client_address:null,company:'Entreprise fictive',company_details:'',notes:null,
  works:Array.from({length:90},(_,i)=>'Travaux terminés '+(i+1)),reserves:[]};
 const before=await PDFDocument.load(await makeDraftReceptionPdf(snapshot));
 assert.equal(before.getTitle(),'Réception des travaux');
 assert.ok(before.getPageCount()>=3);
 const refusal=await makeDraftReceptionPdf(snapshot,'refused');
 const acceptance=await makeDraftReceptionPdf(snapshot,'accepted');
 assert.notDeepEqual(refusal,acceptance);
 const record:SignedReceipt={snapshot,reception_id:snapshot.reception_id,signed_at:'2027-01-01T10:00:00Z',
  outcome:'refused',content_hash:'8'.repeat(64),signatory_client:'Client exemple',signatory_manager:'Samir',
  client_signature:[[[.1,.2],[.4,.7]]],manager_signature:[[[.1,.1],[.3,.7]]]};
 const final=await makeSignedReceptionPdf(record);
 assert.equal((await PDFDocument.load(final)).getTitle(),'Réception des travaux');
 assert.deepEqual(final,await makeSignedReceptionPdf(record));
});
