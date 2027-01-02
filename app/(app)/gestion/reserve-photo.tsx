'use client';

import {useRef,useState} from 'react';
import {Tr,useTranslate} from '@/components/Language';

// Re-encode locally so original GPS metadata and full-size images never leave the phone.
async function compress(file:File){
 if(file.size>20*1024*1024)throw Error();
 const img=new Image(),url=URL.createObjectURL(file);
 try{
  img.src=url;await img.decode();
  const canvas=document.createElement('canvas');
  for(const side of [960,768,576,400]){
   const ratio=Math.min(1,side/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
   canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
   const ctx=canvas.getContext('2d');
   if(!ctx)throw Error();
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const value=canvas.toDataURL('image/jpeg',.75).split(',')[1];
   if(value&&value.length<=96000)return value;
  }
  throw Error();
 }finally{URL.revokeObjectURL(url);}
}

export default function ReservePhoto({initial}:{initial?:string|null}){
 const input=useRef<HTMLInputElement>(null);
 const [value,setValue]=useState(initial||''),[message,setMessage]=useState('');
 const version=useRef(0);
 const t=useTranslate();
 return <div className="stack">
  <label><Tr text="Photo de la réserve (facultative)"/>
   <input ref={input} type="file" accept="image/*" onChange={async e=>{
    const node=e.target,file=node.files?.[0];if(!file)return;
    const key=++version.current;
    const wait=t('Préparation de la photo…');
    setMessage(wait);node.setCustomValidity(wait);
    try{
     const jpeg=await compress(file);if(key!==version.current)return;
     setValue(jpeg);setMessage('');node.setCustomValidity('');
    }catch{
     if(key!==version.current)return;
     const problem=t('Photo illisible ou trop grande. Choisissez une autre photo ou retirez-la.');
     setMessage(problem);node.setCustomValidity(problem);
    }
   }}/>
  </label>
  <small><Tr text="Une photo par réserve, six photos maximum par réception."/></small>
  <input name="photo_jpeg" type="hidden" value={value}/>
  {message&&<small role="status">{message}</small>}
  {value&&<img alt={t('Photo de la réserve')} src={'data:image/jpeg;base64,'+value} style={{width:'100%',maxHeight:175,objectFit:'contain'}}/>}
  {(value||message)&&<button type="button" className="secondary" onClick={()=>{
   version.current++;setMessage('');setValue('');
   if(input.current){input.current.value='';input.current.setCustomValidity('');}
  }}><Tr text="Retirer la photo"/></button>}
 </div>;
}
