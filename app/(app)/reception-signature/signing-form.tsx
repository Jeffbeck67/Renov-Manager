'use client';

import {useActionState,useRef,useState,type PointerEvent} from 'react';
import Link from 'next/link';
import {Tr,useTranslate} from '@/components/Language';
import {receptionOutcomes,receiptSignature,type Strokes} from '@/lib/reception';
import PdfPreview from './pdf-preview';
import css from './reception.module.css';

function Ink({lines}:{lines:Strokes}){
 return lines.map((stroke,i)=><polyline key={i} points={stroke.map(([x,y])=>x*360+','+y*132).join(' ')}
  fill="none" stroke="#142f4b" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/>);
}

function SignaturePad({name,label,signer,value,save,disabled}:{
 name:string;label:string;signer:string;value:Strokes;save:(s:Strokes)=>void;disabled:boolean;
}){
 const t=useTranslate();
 const dialog=useRef<HTMLDialogElement>(null);
 const data=useRef<Strokes>([]),active=useRef<number|null>(null);
 const [lines,render]=useState<Strokes>([]),[limit,setLimit]=useState(false);
 function point(e:PointerEvent<SVGSVGElement>):[number,number]{
  const b=e.currentTarget.getBoundingClientRect();
  const clamp=(x:number)=>Math.round(Math.max(0,Math.min(1,x))*1000)/1000;
  return [clamp((e.clientX-b.left)/b.width),clamp((e.clientY-b.top)/b.height)];
 }
 function show(){render(data.current.map(line=>[...line]));}
 function clear(){data.current=[];active.current=null;setLimit(false);show();}
 function finish(e:PointerEvent<SVGSVGElement>){
  if(active.current!==e.pointerId)return;
  active.current=null;
  if(data.current.at(-1)?.length===1)data.current.pop();
  show();
 }
 const count=()=>data.current.reduce((sum,x)=>sum+x.length,0);
 return <div className={css.pad}>
  <input type="hidden" name={name} value={JSON.stringify(value)}/>
  {value.length>0&&<svg className={css.trace} viewBox="0 0 360 132" role="img" aria-label={t(label)}><Ink lines={value}/></svg>}
  <button className="secondary" type="button" disabled={disabled||!signer.trim()} onClick={()=>{
   clear();dialog.current?.showModal();
  }}>{value.length?'✓ ':''}<Tr text={label}/>{value.length?' · '+t('Refaire'):''}</button>
  <dialog ref={dialog} className={css.dialog} aria-label={t(label)} onClose={clear}>
   <div className={css.sheet}>
    <div><strong><Tr text={label}/></strong> · {signer}</div>
    <div className={css.drawArea}>
     <svg role="img" aria-label={t('Tracez votre signature au doigt')} viewBox="0 0 360 132" preserveAspectRatio="none"
      onPointerDown={e=>{
       if(e.button!==0||active.current!==null)return;
       if(data.current.length>=60||count()>=1999){setLimit(true);return;}
       e.currentTarget.setPointerCapture(e.pointerId);
       active.current=e.pointerId;data.current.push([point(e)]);show();
      }}
      onPointerMove={e=>{
       if(active.current!==e.pointerId)return;
       const line=data.current.at(-1),p=point(e),last=line?.at(-1);
       if(!line||!last||(last[0]===p[0]&&last[1]===p[1]))return;
       if(count()>=2000){setLimit(true);return;}
       line.push(p);show();
      }} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
      <line x1="12" x2="348" y1="108" y2="108" stroke="#c9d7e1" strokeDasharray="3 3"/>
      {!lines.length&&<text x="180" y="67" textAnchor="middle" fontSize="11" fill="#64788e"><Tr text="Tracez votre signature au doigt"/></text>}
      <Ink lines={lines}/>
     </svg>
    </div>
    {limit&&<small role="alert"><Tr text="Limite atteinte. Effacez et recommencez."/></small>}
    <div className={css.actions}>
     <button type="button" className="secondary" onClick={()=>dialog.current?.close()}><Tr text="Annuler"/></button>
     <button type="button" className="secondary" onClick={clear}><Tr text="Effacer"/></button>
     <button className="rm-primary" type="button" disabled={limit||!receiptSignature(JSON.stringify(lines))}
      onClick={()=>{if(active.current===null){save(lines);dialog.current?.close();}}}><Tr text="Valider la signature"/></button>
    </div>
   </div>
  </dialog>
 </div>;
}

export default function SigningForm({id,hash,client,manager,hasOpenReserves,managerDelivery,save,back,canReserve}:{
 id:string;hash:string;client:string;manager:string;hasOpenReserves:boolean;managerDelivery:string|null;
 save:(state:string|null,data:FormData)=>Promise<string|null>;back:string;canReserve:boolean;
}){
 const [error,action,pending]=useActionState(save,null);
 const [names,setNames]=useState([client,manager]);
 const [strokes,setStrokes]=useState<Strokes[]>([[],[]]);
 const [decision,setDecision]=useState(''),[consent,setConsent]=useState(false),[ready,setReady]=useState('');
 const allowed=hasOpenReserves?['reserved','refused'] as const:['accepted','refused'] as const;
 const url='/api/reception-pdf?id='+id+'&draft='+hash+'&decision='+decision;
 const complete=strokes.every(value=>value.length>0)&&names.every(name=>name.trim())&&decision&&ready===url;
 function resetSignatures(){setStrokes([[],[]]);setConsent(false);}
 return <form action={action} className={css.workflow}>
  <input type="hidden" name="id" value={id}/><input type="hidden" name="hash" value={hash}/>
  <PdfPreview key={url} url={url} signed={false} onReady={setReady}/>
  <fieldset className={css.controls} disabled={pending}>
   <legend><Tr text="Décision de réception"/></legend>
   <div className={css.actions}>
    <Link href={back+'&action=reception&edit='+id+'&returnPV='+id}><Tr text="Modifier la visite"/></Link>
    {canReserve&&<Link href={back+'&action=reservation&edit=new&reception='+id+'&returnPV='+id}><Tr text="+ Ajouter une réserve"/></Link>}
   </div>
   <small><Tr text={hasOpenReserves?'Une réserve reste ouverte. La réception sans réserve est indisponible.':'Ajoutez une réserve avant de choisir la réception avec réserves.'}/></small>
   {allowed.map(x=><label key={x} className={css.choice}>
    <input type="radio" name="decision" required value={x} checked={decision===x} onChange={()=>{
     resetSignatures();setReady('');setDecision(x);
    }}/><Tr text={receptionOutcomes[x]}/>
   </label>)}
   <p className="muted"><Tr text="Changer la décision ou un nom efface les signatures."/></p>
   {['client','manager'].map((key,i)=><div key={key} className={css.person}>
    <label><Tr text={i?'Nom de l’artisan':'Nom du client ou de son représentant'}/>
     <input name={key} required maxLength={150} value={names[i]} onChange={e=>{
      resetSignatures();setNames(names.map((n,j)=>i===j?e.target.value:n));
     }}/>
    </label>
    <SignaturePad name={key+'_strokes'} label={i?'Signature de l’artisan':'Signature du client'} signer={names[i]} value={strokes[i]}
     disabled={!decision||ready!==url} save={value=>{setStrokes(strokes.map((s,j)=>i===j?value:s));setConsent(false);}}/>
   </div>)}
   <label className="check"><input type="checkbox" name="consent" value="yes" checked={consent} onChange={e=>setConsent(e.target.checked)} required disabled={!complete}/>
    <Tr text="Les deux signataires ont relu le document et confirment cette version avec leurs signatures."/></label>
   <small><Tr text="Le document signé ne pourra plus être modifié. Les levées de réserves restent suivies à part."/></small>
   {managerDelivery&&<>
    <input type="hidden" name="manager_delivery_address" value={managerDelivery}/>
    <label className="check"><input type="checkbox" name="send_manager" value="yes"/>
     <Tr text="Envoyer une copie au manager"/> · {managerDelivery}</label>
   </>}
   {error&&<p role="alert" className="notice error"><Tr text={error}/></p>}
   <button type="submit" className="rm-primary" disabled={pending||!consent||!complete}>
    <Tr text={pending?'Enregistrement…':'Enregistrer la réception signée'}/>
   </button>
  </fieldset>
 </form>;
}
