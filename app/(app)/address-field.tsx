'use client';
import {Tr} from '@/components/Language';
import {useState,useRef} from 'react';
export default function AddressField({initial=''}:{initial?:string}){
 const [address,setAddress]=useState(initial);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const revision=useRef(0);
 async function locate(){
  if(!navigator.geolocation){setMessage('La localisation est indisponible sur cet appareil. Saisissez l’adresse manuellement.');return;}
  setBusy(true);setMessage('');
  const current=revision.current;
  try{
   const pos=await new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:15000,maximumAge:0}));
   const {latitude,longitude,accuracy}=pos.coords;
   const params=new URLSearchParams({latitude:String(latitude),longitude:String(longitude),localityLanguage:'fr'});
   const response=await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?'+params.toString(),{signal:AbortSignal.timeout(10000),cache:'no-store'});
   if(!response.ok)throw new Error('Adresse indisponible');
   const data=await response.json();
   if(revision.current!==current){setMessage('Adresse saisie conservée.');return;}
   const city=data.city||data.locality;
   const value=[...new Set([data.postcode,city,data.countryName].filter(Boolean))].join(' ');
   if(!value)throw new Error('Adresse indisponible');
   setAddress(value);
   setMessage('Localité détectée (précision GPS '+Math.round(accuracy)+' m). Complétez le numéro et la rue manuellement.');
  }catch{setMessage('Localisation ou adresse indisponible. Vérifiez les autorisations et saisissez l’adresse manuellement.');}
  finally{setBusy(false);}
 }
 return <div><label htmlFor="project-address"><Tr text={"Adresse du chantier"}/></label><div style={{display:'flex',gap:8,alignItems:'center',marginTop:4}}><input id="project-address" name="address" autoComplete="street-address" value={address} onChange={e=>{revision.current++;setAddress(e.target.value)}} placeholder="Numéro, rue, code postal, ville" style={{flex:1,minWidth:0}}/><button type="button" className="secondary" disabled={busy} onClick={locate} aria-label="Utiliser ma position actuelle" title="Utiliser ma position actuelle" style={{display:'grid',placeItems:'center',minWidth:44,minHeight:44}}>{busy?'…':<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>}</button></div><p className="muted" style={{fontSize:11,margin:'5px 0'}}><Tr text={"Le bouton transmet votre position GPS à un service de géocodage externe pour retrouver la localité."}/></p>{message&&<p role="status" className="muted" style={{margin:'5px 0'}}><Tr text={message}/></p>}</div>
}
