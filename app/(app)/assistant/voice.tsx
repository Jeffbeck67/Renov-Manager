'use client';

import {useEffect,useRef,useState} from 'react';
import {useLocale} from '@/components/Language';

type Recorder={
 lang:string; continuous:boolean; interimResults:boolean;
 onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;
 onerror:(()=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void;
};
type Factory=new()=>Recorder;
function recognition(){
 const w=window as Window&{SpeechRecognition?:Factory;webkitSpeechRecognition?:Factory};
 return w.SpeechRecognition??w.webkitSpeechRecognition;
}
export default function Voice({ask,onActive,read,disabled}:{
 ask?:(text:string)=>Promise<string>;onActive:(active:boolean)=>void;read:string;disabled:boolean;
}){
 const lang=useLocale()==='ar'?'ar-SA':'fr-FR';
 const t=(fr:string,ar:string)=>lang==='fr-FR'?fr:ar;
 const [available,setAvailable]=useState(false),[speech,setSpeech]=useState(false);
 const [state,setState]=useState(''),[message,setMessage]=useState('');
 const current=useRef<Recorder|null>(null),turn=useRef(0),latest=useRef(ask);
 useEffect(()=>{latest.current=ask;},[ask]);
 function cancel(){
  turn.current++;
  const mic=current.current;current.current=null;
  if(mic){mic.onend=mic.onresult=mic.onerror=null;mic.abort();}
  window.speechSynthesis?.cancel();
 }
 function stop(){
  cancel();onActive(false);setState('');
 }
 useEffect(()=>{
  setAvailable(!!recognition()&&window.isSecureContext);
  setSpeech(!!window.speechSynthesis&&!!window.SpeechSynthesisUtterance);
  function hidden(){if(document.hidden)stop();}
  document.addEventListener('visibilitychange',hidden);
  return ()=>{document.removeEventListener('visibilitychange',hidden);cancel();};
 },[lang]);
 function fail(){
  stop();setMessage(t('Voix indisponible. Vérifiez les autorisations ou utilisez le clavier.','تحقق من أذونات الصوت أو استخدم لوحة المفاتيح.'));
 }
 function say(text:string,id:number,again:boolean){
  if(id!==turn.current)return;
  if(!text||!speech){stop();return;}
  setState(t('Lecture','قراءة'));
  const line=new SpeechSynthesisUtterance(text.slice(0,700));line.lang=lang;
  line.onend=()=>{if(id===turn.current){if(again)listen(id);else stop();}};
  line.onerror=()=>{if(id===turn.current)fail();};
  try{window.speechSynthesis.speak(line);}catch{fail();}
 }
 function listen(id:number){
  const Factory=recognition();
  if(!Factory||id!==turn.current)return;
  let text='';
  const mic=new Factory();
  current.current=mic;
  mic.lang=lang;mic.continuous=false;mic.interimResults=false;
  setState(t('À votre écoute','أستمع إليك'));
  mic.onresult=e=>{text=Array.from(e.results,r=>r[0]?.transcript).join(' ').trim();};
  mic.onerror=()=>{if(id===turn.current)fail();};
  mic.onend=async()=>{
   if(id!==turn.current)return;
   current.current=null;
   if(!text||/^(stop|arrêter|arrête|توقف)[.!؟]?$/i.test(text)){stop();return;}
   setState(t('Recherche','بحث'));
   const answer=await latest.current?.(text)??'';
   if(id===turn.current)say(answer,id,true);
  };
  try{mic.start();}catch{fail();}
 }
 function start(loop:boolean){
  cancel();setMessage('');onActive(true);
  if(loop)listen(turn.current);else say(read,turn.current,false);
 }
 if(!speech||(!ask&&!read&&!state))return null;
 return <div className="stack">
  {state?<button type="button" className="secondary" onClick={stop}>{state} · {t('Arrêter','توقف')}</button>:
   <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{available&&ask&&<button type="button" className="secondary" disabled={disabled} onClick={()=>start(true)}>{t('Conversation vocale','محادثة صوتية')}</button>}
    {read&&<button type="button" className="secondary" disabled={disabled} onClick={()=>start(false)}>{t('Écouter','استماع')}</button>}</div>}
  {available&&ask&&<small className="muted">{t('En conversation, le micro se rouvre après chaque réponse. Dites « stop » ou touchez Arrêter. Le navigateur peut traiter la voix en ligne.','في المحادثة يعاد فتح الميكروفون بعد كل رد. قل «توقف» أو اضغط زر التوقف. قد يعالج المتصفح الصوت عبر الإنترنت.')}</small>}
  {message&&<small role="status">{message}</small>}
 </div>;
}
