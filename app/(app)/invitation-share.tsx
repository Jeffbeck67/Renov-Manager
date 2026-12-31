'use client';
import {Tr} from '@/components/Language';
import {useState,useRef} from 'react';
export default function InvitationShare({url,email,role}:{url:string;email:string;role:string}){
 const [feedback,setFeedback]=useState('');const field=useRef<HTMLInputElement>(null);
 const message='Bonjour, vous êtes invité à rejoindre Renov Manager en tant que '+(role==='manager'?'Manager':'Artisan')+'. Ouvrez ce lien et utilisez votre adresse e-mail invitée : '+url+'\nCe lien est valable sept jours.';
 async function copy(){try{await navigator.clipboard.writeText(url);setFeedback('Lien copié.');}catch{field.current?.focus();field.current?.select();setFeedback('Sélectionnez et copiez le lien manuellement.');}}
 async function share(){try{if(navigator.share){await navigator.share({title:'Invitation Renov Manager',text:message});setFeedback('');}else await copy();}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))await copy();}}
 return <div className="stack"><label><Tr text={"Lien personnel"}/><input ref={field} readOnly value={url} onFocus={e=>e.target.select()}/></label><div className="rm-form-actions"><button type="button" className="secondary" onClick={copy}><Tr text={"Copier le lien"}/></button><button type="button" className="secondary" onClick={share}><Tr text={"Partager"}/></button></div><div className="rm-form-actions"><a className="button secondary" href={'mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent('Invitation Renov Manager')+'&body='+encodeURIComponent(message)}><Tr text={"E-mail"}/></a><a className="button secondary" href={'https://wa.me/?text='+encodeURIComponent(message)} target="_blank" rel="noopener noreferrer">WhatsApp</a><a className="button secondary" href={'sms:?body='+encodeURIComponent(message)}>SMS</a></div><p role="status"><Tr text={feedback}/></p></div>;
}
