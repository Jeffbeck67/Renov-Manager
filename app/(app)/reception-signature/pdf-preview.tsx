'use client';

import {useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {Tr,useTranslate} from '@/components/Language';
import css from './reception.module.css';

export default function PdfPreview({url,signed,onReady}:{url:string;signed:boolean;onReady?:(url:string)=>void}){
 const t=useTranslate();
 const canvas=useRef<HTMLCanvasElement>(null);
 const [doc,setDoc]=useState<PDFDocumentProxy|null>(null),[page,setPage]=useState(1);
 const [error,setError]=useState(''),[zoom,setZoom]=useState(false),[rendered,setRendered]=useState(0);
 const [file,setFile]=useState<File|null>(null),[retries,setRetries]=useState(0);
 const [failedShare,setFailedShare]=useState(false);
 useEffect(()=>{
  const abort=new AbortController();
  let disposed=false,job:ReturnType<typeof import('pdfjs-dist').getDocument>|undefined;
  async function load(){
   setError('');setRendered(0);setDoc(null);setFile(null);setPage(1);
   const [pdfjs,response]=await Promise.all([import('pdfjs-dist'),fetch(url+'&inline=1',{cache:'no-store',signal:abort.signal})]);
   if(disposed)return;
   if(response.status===409){setError('Le document a changé. Actualisez la page avant de signer.');return;}
   if(!response.ok||!response.headers.get('content-type')?.includes('application/pdf'))throw Error();
   const bytes=await response.arrayBuffer();
   if(disposed)return;
   if(signed){
    const pdf=new File([bytes],'Reception-des-travaux.pdf',{type:'application/pdf'});
    if(navigator.canShare?.({files:[pdf]}))setFile(pdf);
   }
   pdfjs.GlobalWorkerOptions.workerSrc='/api/pdf-worker?v='+pdfjs.version;
   job=pdfjs.getDocument({data:new Uint8Array(bytes),useWorkerFetch:false});
   const result=await job.promise;
   if(!disposed)setDoc(result);
  }
  void load().catch(()=>{if(!disposed)setError('Impossible de charger le PDF.');});
  return ()=>{disposed=true;abort.abort();void job?.destroy();};
 },[url,signed,retries]);
 useEffect(()=>{
  if(!doc)return;
  let disposed=false,render:{cancel:()=>void}|undefined;
  async function draw(pdf:PDFDocumentProxy){
   const sheet=await pdf.getPage(page);
   if(disposed||!canvas.current)return;
   const node=canvas.current;
   const view=sheet.getViewport({scale:2.35});
   node.width=Math.round(view.width);node.height=Math.round(view.height);
   const job=sheet.render({canvas:node,viewport:view});render=job;
   await job.promise;
   if(disposed)return;
   setRendered(page);onReady?.(url);
  }
  void draw(doc).catch(()=>{if(!disposed)setError('Impossible de charger le PDF.');});
  return ()=>{disposed=true;render?.cancel();};
 },[doc,page,onReady,url]);
 const count=doc?.numPages??0;
 function move(value:number){
  setPage(value);
  canvas.current?.parentElement?.scrollTo(0,0);
 }
 return <section className={css.viewer} aria-label={t('Aperçu du PDF')}>
  <div className={css.tools}>
   <div className={css.pager}>
    <button type="button" disabled={page<=1} aria-label={t('Page précédente')} onClick={()=>move(page-1)}>‹</button>
    <span dir="ltr">{count?page+' / '+count:'…'}</span>
    <button type="button" disabled={page>=count} aria-label={t('Page suivante')} onClick={()=>move(page+1)}>›</button>
   </div>
   <button type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}><Tr text={zoom?'Ajuster':'Agrandir'}/></button>
   <a href={url+'&inline=1'} target="_blank" rel="noopener noreferrer"><Tr text="Ouvrir le PDF"/> ↗</a>
  </div>
  {error?<div className={css.error} role="alert"><Tr text={error}/> <button type="button" onClick={()=>setRetries(n=>n+1)}><Tr text="Réessayer"/></button> <a href=""><Tr text="Actualiser"/></a></div>:
   <div className={css.paper} data-zoom={zoom} aria-busy={rendered!==page}>
    {rendered!==page&&<p role="status"><Tr text="Préparation du PDF…"/></p>}
    <canvas ref={canvas} aria-label={t('Page')+' '+page} style={{visibility:rendered===page?'visible':'hidden'}}/>
   </div>}
  {signed&&<div className={css.download}>
   <a href={url} className="rm-primary"><Tr text="Télécharger la réception signée (PDF)"/></a>
   {file&&<button type="button" className="secondary" onClick={async()=>{
    setFailedShare(false);
    try{await navigator.share({files:[file],title:t('Réception des travaux')});}
    catch(e){if((e as Error).name!=='AbortError')setFailedShare(true);}
   }}><Tr text="Partager"/></button>}
   {failedShare&&<small><Tr text="Partage indisponible. Téléchargez le PDF."/></small>}
  </div>}
 </section>;
}
