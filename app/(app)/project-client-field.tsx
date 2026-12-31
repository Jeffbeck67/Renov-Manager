'use client';
import {Tr} from '@/components/Language';
import {useState} from 'react';
export default function ProjectClientField({clients,initial=''}:{clients:{id:string;name:string}[];initial?:string}){
 const [selected,setSelected]=useState(initial);
 return <><label><Tr text={"Client"}/><select name="client_id" value={selected} onChange={e=>setSelected(e.target.value)}><option value=""><Tr text={"Sans client"}/></option><option value="new"><Tr text={"+ Nouveau client"}/></option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>{selected==='new'&&<fieldset className="stack" style={{border:'1px solid #d5dbe2',borderRadius:8,padding:12}}><legend><Tr text={"Nouveau client"}/></legend><label><Tr text={"Nom du client"}/><input name="new_client_name" required maxLength={200} autoComplete="name"/></label><label><Tr text={"Adresse e-mail (facultatif)"}/><input name="new_client_email" type="email" maxLength={254} autoComplete="email"/></label><label><Tr text={"Téléphone (facultatif)"}/><input name="new_client_phone" type="tel" maxLength={100} autoComplete="tel"/></label><p className="muted"><Tr text={"Le client sera créé et associé au chantier lors de l’enregistrement."}/></p></fieldset>}</>;
}
