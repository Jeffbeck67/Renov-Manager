'use client';
import {Tr} from '@/components/Language';
import {useState} from 'react';
import {labourPresets} from '@/lib/labour-presets';
export default function LabourDuration({value,onChange,automatic=false,initial=''}:{value?:string;onChange?:(v:string)=>void;automatic?:boolean;initial?:string}){
 const [local,setLocal]=useState(initial);
 const hours=value??local;
 const exact=labourPresets.some(([v])=>v===hours);
 const selectValue=hours;
 const set=(v:string)=>{setLocal(v);onChange?.(v)};
 return <label><Tr text={"Durée de main-d’œuvre"}/><select name="labour_hours" value={selectValue} onChange={e=>set(e.target.value)}><option value=""><Tr text={automatic?'Durée standard calculée':'Non définie'}/></option>{labourPresets.map(([v,label])=><option key={v} value={v}><Tr text={label}/></option>)}{!exact&&hours!==''&&<option value={hours}>Durée existante : {Number(hours).toLocaleString('fr-FR',{maximumFractionDigits:3})} h</option>}</select></label>;
}
