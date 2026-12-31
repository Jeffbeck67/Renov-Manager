import {Tr} from '@/components/Language';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { printReceiptDate, receptionId, receptionOutcomes, receiptSignature, type ReceiptSnapshot, type SignedReceipt } from '@/lib/reception';
import SigningForm from './signing-form';
import { Submit } from '@/components/Submit';
import { managerEmail } from '@/lib/reception-email';
import { deliverToSigningManager, receptionDeliveryMode, type DeliveryRow } from '@/lib/reception-email-server';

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
 const args={p_reception:id,p_hash:hash,p_outcome:decision,
    p_client:client,p_manager:manager,p_client_strokes:a,p_manager_strokes:b,p_consent:true};
 const send=get('send_manager')==='yes';
 const config=send ? await receptionDeliveryMode(user) : null;
 if(send&&(!config||config.recipient!==managerEmail(get('manager_delivery_address'))))
  return 'L’adresse manager ou la configuration a changé. Actualisez la page avant de confirmer l’envoi.';
 const result=send
  ? await db.rpc(config?.transport==='gmail'?'sign_reception_queue_gmail':'sign_reception_queue_manager_email',{...args,p_expected_manager_email:config!.recipient})
  : await db.rpc('record_reception_signature',args);
 if(result.error?.code==='40001')return 'Le document a changé depuis son ouverture. Actualisez la page et relisez-le avant de signer.';
 if(result.error?.message==='manager_gmail_not_connected')return 'Reconnectez Gmail avant de demander l’envoi.';
 if(result.error?.message==='manager_address_changed')return 'L’adresse confirmée a changé. Actualisez la page.';
 if(result.error?.code==='22023')return 'La décision ne correspond pas à l’état des réserves. Vérifiez le dossier.';
 if(result.error)return 'Le PV n’a pas été enregistré. Vérifiez vos droits ou réessayez.';
 if(send&&result.data) await deliverToSigningManager(id).catch(()=>undefined);
 redirect('/reception-signature?id='+id);
}

async function retryDelivery(form: FormData) {
 'use server';
 const id=String(form.get('id')??'');
 if(!receptionId.test(id))redirect('/gestion?tab=reception');
 await deliverToSigningManager(id).catch(()=>undefined);
 redirect('/reception-signature?id='+id);
}

function DeliveryStatus({delivery, pilot, id}: {delivery:DeliveryRow|null;pilot:string|null;id:string}) {
 if(!delivery) return <p className="muted">{pilot
  ? 'Aucun envoi demandé pour cette version du PV.'
  : 'Envoi automatique non activé pour ce compte. Le PDF reste téléchargeable.'}</p>;
 const time=Date.now();
 const expired=delivery.attempts>=8||Boolean(delivery.transport==='resend'&&delivery.first_attempt_at&&time-Date.parse(delivery.first_attempt_at)>=23*60*60*1000);
 const stuck=delivery.status==='sending'&&Boolean(delivery.last_attempt_at&&time-Date.parse(delivery.last_attempt_at)>=120_000);
 const retryable=Boolean(pilot===delivery.recipient&&!expired&&(delivery.status==='retryable'||delivery.status==='queued'||(stuck&&delivery.transport==='resend')));
 const state=delivery.status==='accepted' ? 'Accepté par le service d’e-mail' : delivery.status==='rejected'
   ? 'Envoi refusé par le service d’e-mail'
   : delivery.status==='uncertain'||(stuck&&delivery.transport==='gmail')?'Envoi Gmail non confirmé. Regardez dans vos messages envoyés avant tout nouvel envoi.'
   : expired?'Envoi non confirmé : relance automatique bloquée pour éviter un doublon'
   : delivery.status==='retryable'?'Envoi non confirmé, vous pouvez réessayer'
   : delivery.status==='sending'?'Envoi en cours, actualisez la page dans un instant':'Envoi en attente';
 return <section className="stack" aria-label="Envoi au manager">
  <p role="status">{state} · {delivery.recipient}</p>
  {retryable&&<form action={retryDelivery}><input type="hidden" name="id" value={id}/>
    <Submit className="secondary"><Tr text={"Réessayer l’envoi au manager"}/></Submit>
  </form>}
 </section>;
}

export default async function SignReception({searchParams}: {searchParams:Promise<{id?:string}>}) {
 const {id}=await searchParams;
 if(!id||!receptionId.test(id))redirect('/gestion?tab=reception');
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/connexion');
 const [signedResult,previewResult,profileResult,deliveryResult,mode]=await Promise.all([
  db.from('reception_signed_records').select('signed_at,outcome,signatory_client,signatory_manager,content_hash,snapshot').eq('reception_id',id).maybeSingle(),
  db.rpc('reception_signing_preview',{p_reception:id}),
  db.from('profiles').select('full_name').eq('id',user.id).maybeSingle(),
  db.from('reception_manager_delivery').select('recipient,status,transport,attempts,first_attempt_at,last_attempt_at,accepted_at').eq('reception_id',id).maybeSingle(),
  receptionDeliveryMode(user),
 ]);
 const pilot=mode?.recipient??null;
 const preview=previewResult.data as {data:ReceiptSnapshot;hash:string}|null;
 const signed=signedResult.data as Omit<SignedReceipt,'client_signature'|'manager_signature'|'reception_id'>|null;
 const s=signed?.snapshot??preview?.data;
 if (!s || signedResult.error) return <section className="rm-panel" style={{margin:20}}><h1><Tr text={"PV indisponible"}/></h1><p><Tr text={"Ce document est réservé au manager du chantier et doit être activé dans cet environnement."}/></p><Link href="/gestion?tab=reception"><Tr text={"Retour aux réceptions"}/></Link></section>;
 const back='/gestion?tab=reception&project='+s.project_id;
 return <main className="rm-panel stack" style={{maxWidth:820,margin:'20px auto'}}>
  <Link href={back}><Tr text={"← Réception du chantier"}/></Link>
  <Link href="/reception-gmail"><Tr text={"Gérer l’envoi Gmail au manager"}/></Link>
  <h1>{signed?'Procès-verbal de réception signé':'Relire et signer le procès-verbal'}</h1>
  <p><strong>{s.project}</strong>{s.address?' · '+s.address:''}</p>
  <p><Tr text={"Date de visite :"}/> {printReceiptDate(s.date)} · Entreprise : {s.company}</p>
  {s.company_details&&<p>{s.company_details}</p>}
  {s.client&&<p><Tr text={"Client :"}/> {s.client}{s.client_address?' · '+s.client_address:''}</p>}
  {s.notes&&<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{s.notes}</p>}
  <h2><Tr text={"Réserves au moment de la réception"}/></h2>
  {!s.reserves.length?<p><Tr text={"Aucune réserve saisie."}/></p>:<ul>{s.reserves.map((r,i)=><li key={i}>
    <strong>{r.title}</strong>{r.description?' : '+r.description:''}{r.due_date?' · Échéance '+printReceiptDate(r.due_date):''}
    {r.resolved_at?' · Levée le '+printReceiptDate(r.resolved_at):' · À lever'}
   </li>)}</ul>}
  {signed?<section className="stack">
   <p><strong>{receptionOutcomes[signed.outcome]}</strong></p>
   <p><Tr text={"Enregistré le"}/> {new Date(signed.signed_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})} par {signed.signatory_client} et {signed.signatory_manager}.</p>
   <Link href={'/api/reception-pdf?id='+id} className="rm-primary"><Tr text={"Télécharger le PV signé (PDF)"}/></Link>
   <p className="muted"><Tr text={"Version figée. Aucun envoi au client."}/></p>
   <DeliveryStatus delivery={deliveryResult.data as DeliveryRow|null} pilot={!deliveryResult.data||deliveryResult.data.transport===mode?.transport?pilot:null} id={id}/>
  </section>:preview&&<SigningForm id={id} hash={preview.hash} client={s.client??''} manager={profileResult.data?.full_name??''}
   hasOpenReserves={s.reserves.some(v=>!v.resolved_at)} managerDelivery={deliveryResult.error ? null : pilot} save={record}/>}
 </main>;
}
