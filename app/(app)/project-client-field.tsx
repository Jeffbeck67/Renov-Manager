'use client';
import {useState} from 'react';
export default function ProjectClientField({clients,initial=''}:{clients:{id:string;name:string}[];initial?:string}){
 const [selected,setSelected]=useState(initial);
 return <><label>Client<select name="client_id" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Sans client</option><option value="new">+ Nouveau client</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>{selected==='new'&&<fieldset className="stack" style={{border:'1px solid #d5dbe2',borderRadius:8,padding:12}}><legend>Nouveau client</legend><label>Nom du client<input name="new_client_name" required maxLength={200} autoComplete="name"/></label><label>Adresse e-mail (facultatif)<input name="new_client_email" type="email" maxLength={254} autoComplete="email"/></label><label>Téléphone (facultatif)<input name="new_client_phone" type="tel" maxLength={100} autoComplete="tel"/></label><p className="muted">Le client sera créé et associé au chantier lors de l’enregistrement.</p></fieldset>}</>;
}
