import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { printReceiptDate, receptionId, receptionOutcomes, receiptSignature, type ReceiptSnapshot, type SignedReceipt } from '@/lib/reception';
import SigningForm from './signing-form';

async function record(_state: string | null, form: FormData) {
 'use server';
 const get = (k: string) => String(form.get(k) ?? '').trim();
 const id=get('id'),hash=get('hash'),decision=get('decision'),client=get('client'),manager=get('manager');
 const a=receiptSignature(get('client_strokes')),b=receiptSignature(get('manager_strokes'));
 if (!receptionId.test(id)||! /^[0-9a-f]{64}$/.test(hash)) return 'Document indisponible. Actualisez la page.';
 if (!client||!manager||client.length>150||manager.length>150||!Object.hasOwn(receptionOutcomes,decision)||!a||!b||get('consent')!=='yes')
   return 'Renseignez la décision, les deux noms et signatures, puis confirmez la relecture.';
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/connexion');
 const result=await db.rpc('record_reception_signature',{p_reception:id,p_hash:hash,p_outcome:decision,
    p_client:client,p_manager:manager,p_client_strokes:a,p_manager_strokes:b,p_consent:true});
 if(result.error?.code==='40001')return 'Le document a changé depuis son ouverture. Actualisez la page et relisez-le avant de signer.';
 if(result.error?.code==='22023')return 'La décision ne correspond pas à l’état des réserves. Vérifiez le dossier.';
 if(result.error)return 'Le PV n’a pas été enregistré. Vérifiez vos droits ou réessayez.';
 redirect('/reception-signature?id='+id);
}

export default async function SignReception({searchParams}: {searchParams:Promise<{id?:string}>}) {
 const {id}=await searchParams;
 if(!id||!receptionId.test(id))redirect('/gestion?tab=reception');
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/connexion');
 const [signedResult,previewResult,profileResult]=await Promise.all([
  db.from('reception_signed_records').select('signed_at,outcome,signatory_client,signatory_manager,content_hash,snapshot').eq('reception_id',id).maybeSingle(),
  db.rpc('reception_signing_preview',{p_reception:id}),
  db.from('profiles').select('full_name').eq('id',user.id).maybeSingle()
 ]);
 const preview=previewResult.data as {data:ReceiptSnapshot;hash:string}|null;
 const signed=signedResult.data as Omit<SignedReceipt,'client_signature'|'manager_signature'|'reception_id'>|null;
 const s=signed?.snapshot??preview?.data;
 if (!s || signedResult.error) return <section className="rm-panel" style={{margin:20}}><h1>PV indisponible</h1><p>Ce document est réservé au manager du chantier et doit être activé dans cet environnement.</p><Link href="/gestion?tab=reception">Retour aux réceptions</Link></section>;
 const back='/gestion?tab=reception&project='+s.project_id;
 return <main className="rm-panel stack" style={{maxWidth:820,margin:'20px auto'}}>
  <Link href={back}>← Réception du chantier</Link>
  <h1>{signed?'Procès-verbal de réception signé':'Relire et signer le procès-verbal'}</h1>
  <p><strong>{s.project}</strong>{s.address?' · '+s.address:''}</p>
  <p>Date de visite : {printReceiptDate(s.date)} · Entreprise : {s.company}</p>
  {s.company_details&&<p>{s.company_details}</p>}
  {s.client&&<p>Client : {s.client}{s.client_address?' · '+s.client_address:''}</p>}
  {s.notes&&<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{s.notes}</p>}
  <h2>Réserves au moment de la réception</h2>
  {!s.reserves.length?<p>Aucune réserve saisie.</p>:<ul>{s.reserves.map((r,i)=><li key={i}>
    <strong>{r.title}</strong>{r.description?' : '+r.description:''}{r.due_date?' · Échéance '+printReceiptDate(r.due_date):''}
    {r.resolved_at?' · Levée le '+printReceiptDate(r.resolved_at):' · À lever'}
   </li>)}</ul>}
  {signed?<section className="stack">
   <p><strong>{receptionOutcomes[signed.outcome]}</strong></p>
   <p>Enregistré le {new Date(signed.signed_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})} par {signed.signatory_client} et {signed.signatory_manager}.</p>
   <Link href={'/api/reception-pdf?id='+id} className="rm-primary">Télécharger le PV signé (PDF)</Link>
   <p className="muted">Version figée. L’envoi automatique n’est pas activé sur la préversion.</p>
  </section>:preview&&<SigningForm id={id} hash={preview.hash} client={s.client??''} manager={profileResult.data?.full_name??''}
   hasOpenReserves={s.reserves.some(v=>!v.resolved_at)} save={record}/>}
 </main>;
}
