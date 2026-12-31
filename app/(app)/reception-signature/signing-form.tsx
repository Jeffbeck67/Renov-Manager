'use client';
import {Tr} from '@/components/Language';
import { useActionState, useRef, useState, type PointerEvent } from 'react';
import { Submit } from '@/components/Submit';
import { receptionOutcomes, type Strokes } from '@/lib/reception';

function SignaturePad({ name, label }: { name: string; label: string }) {
  const data = useRef<Strokes>([]);
  const active = useRef<number | null>(null);
  const [lines, render] = useState<Strokes>([]);
  function point(e: PointerEvent<SVGSVGElement>): [number, number] {
    const b = e.currentTarget.getBoundingClientRect();
    const scale = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 1000) / 1000;
    return [scale((e.clientX - b.left) / b.width), scale((e.clientY - b.top) / b.height)];
  }
  function show() { render(data.current.map(stroke => [...stroke])); }
  function finish(e: PointerEvent<SVGSVGElement>) {
    if (active.current !== e.pointerId) return;
    active.current = null;
    if (data.current.at(-1)?.length === 1) data.current.pop();
    show();
  }
  return <fieldset style={{margin:0,padding:12,border:'1px solid #b8c5d3',borderRadius:8,minWidth:0}}>
    <legend>{label}</legend>
    <svg role="img" aria-label={label + ' : tracez au doigt ou à la souris'} viewBox="0 0 360 132" preserveAspectRatio="none"
      style={{width:'100%',height:132,display:'block',touchAction:'none',background:'#fff',border:'1px solid #8a9ab2',borderRadius:4}}
      onPointerDown={e => {
        if (e.button !== 0 || active.current !== null || data.current.length >= 60
          || data.current.reduce((sum,stroke)=>sum+stroke.length,0) >= 1999) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        active.current=e.pointerId;
        data.current.push([point(e)]);
        show();
      }}
      onPointerMove={e => {
        if(active.current!==e.pointerId) return;
        const line=data.current.at(-1), p=point(e), last=line?.at(-1);
        if (!line || !last || (p[0]===last[0] && p[1]===last[1]) || data.current.reduce((n,s)=>n+s.length,0)>=2000) return;
        line.push(p); show();
      }} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
      {lines.map((stroke,i)=><polyline key={i} points={stroke.map(([x,y])=>`${x*360},${y*132}`).join(' ')}
        fill="none" stroke="#15263b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>
    <input type="hidden" name={name} value={JSON.stringify(lines.filter(line=>line.length>=2))} />
    <button className="secondary" type="button" onClick={()=>{data.current=[]; active.current=null; show();}}><Tr text={"Effacer"}/> {label.toLowerCase()}</button>
  </fieldset>;
}

export default function SigningForm({ id, hash, client, manager, hasOpenReserves, managerDelivery, save }: {
  id:string; hash:string; client:string; manager:string; hasOpenReserves:boolean; managerDelivery:string|null;
  save:(state:string|null,data:FormData)=>Promise<string|null>;
}) {
 const [error,action]=useActionState(save,null);
 const [clientName, setClientName] = useState(client);
 const [managerName, setManagerName] = useState(manager);
 const [decision, setDecision] = useState('');
 const [consent, setConsent] = useState(false);
 const allowed = hasOpenReserves ? ['reserved','refused'] as const : ['accepted','refused'] as const;
 return <form action={action} className="stack">
  <input type="hidden" name="id" value={id}/><input type="hidden" name="hash" value={hash}/>
  <label>Décision de réception
   <select name="decision" required value={decision} onChange={event=>setDecision(event.target.value)}><option value=""><Tr text={"Choisir la décision"}/></option>
    {allowed.map(x=><option key={x} value={x}>{receptionOutcomes[x]}</option>)}
   </select>
  </label>
  <div className="grid">
   <div className="stack"><label><Tr text={"Nom du client ou de son représentant"}/><input name="client" value={clientName} onChange={event=>setClientName(event.target.value)} maxLength={150} required /></label><SignaturePad name="client_strokes" label="Signature du client"/></div>
   <div className="stack"><label><Tr text={"Nom du manager"}/><input name="manager" value={managerName} onChange={event=>setManagerName(event.target.value)} maxLength={150} required /></label><SignaturePad name="manager_strokes" label="Signature du manager"/></div>
  </div>
  <label className="check"><input type="checkbox" name="consent" value="yes" checked={consent} onChange={event=>setConsent(event.target.checked)} required />
   Les deux signataires ont relu ce procès-verbal et acceptent d’enregistrer cette version avec leurs signatures.</label>
  <p className="muted"><Tr text={"Le document signé ne pourra plus être modifié. Les levées de réserves restent suivies à part."}/></p>
  {managerDelivery ? <>
   <input type="hidden" name="manager_delivery_address" value={managerDelivery}/>
   <label className="check"><input type="checkbox" name="send_manager" value="yes" defaultChecked />
    Après signature, envoyer le PV uniquement à votre compte manager : {managerDelivery}.</label>
  </> : <p className="muted"><Tr text={"Envoi e-mail non activé pour votre compte. Le PDF signé restera téléchargeable."}/></p>}
  {managerDelivery && <p className="muted"><Tr text={"Le client ne recevra aucun e-mail."}/></p>}
  {error&&<p role="alert" className="notice error">{error}</p>}
  <Submit className="rm-primary"><Tr text={"Enregistrer le PV signé"}/></Submit>
 </form>;
}
