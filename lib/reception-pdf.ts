import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import { printReceiptDate, receptionOutcomes, type SignedReceipt, type ReceiptSnapshot, type Strokes } from './reception.ts';

export function makeSignedReceptionPdf(signed:SignedReceipt){
 return renderReceipt(signed.snapshot,signed,signed.outcome);
}
export function makeDraftReceptionPdf(snapshot:ReceiptSnapshot,outcome?:SignedReceipt['outcome']){
 return renderReceipt(snapshot,null,outcome);
}
async function renderReceipt(s:ReceiptSnapshot,signed:SignedReceipt|null,outcome?:SignedReceipt['outcome']) {
 const pdf=await PDFDocument.create(), font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const arabic=/\p{Script=Arabic}/u;
 const hasArabic=arabic.test(JSON.stringify(signed??s));
 pdf.registerFontkit(fontkit);
 const arabicFont=hasArabic?await pdf.embedFont(await readFile(process.cwd()+'/node_modules/@expo-google-fonts/noto-sans-arabic/400Regular/NotoSansArabic_400Regular.ttf'),{subset:true,customName:'NotoSansArabic'}):null;
 const date=signed?new Date(signed.signed_at):new Date();
 pdf.setCreationDate(date); pdf.setModificationDate(date);
 const legacy=!!signed&&!s.works;
 const title=legacy?'Procès-verbal de réception signé':'Réception des travaux';
 pdf.setTitle(title); pdf.setCreator('Renov Manager');
 const ink=rgb(.08,.15,.23), width=595.28,height=841.89,margin=44;
 let page!:PDFPage,y=0;
 const accent=rgb(.05,.4,.39),gray=rgb(.34,.41,.48),light=rgb(.83,.87,.9);
 function newPage(){
  page=pdf.addPage([width,height]);
  if(legacy){y=height-margin;return;}
  y=height-98;
  page.drawRectangle({x:0,y:height-57,width,height:57,color:ink});
  page.drawText('RENOV MANAGER    /    RÉCEPTION',{x:margin,y:height-33,font:bold,size:10,color:rgb(1,1,1)});
  const stamp=signed?'RÉCEPTION SIGNÉE':'BROUILLON · NON SIGNÉ';
  page.drawText(stamp,{x:width-margin-bold.widthOfTextAtSize(stamp,10),y:height-33,font:bold,size:10,color:rgb(1,.77,.46)});
 }
 function ensure(n:number) { if(y-n<margin)newPage(); }
 function output(value:string,size=11,heavy=false,left=margin,max=width-2*margin) {
  const f=heavy?bold:font;
  const leading=arabicFont&&arabic.test(value)?size+12:size+6;
  type Run={body:string;rtl:boolean;advance:number};
  const measure=(body:string,rtl:boolean)=>(rtl&&arabicFont?arabicFont:f).widthOfTextAtSize(body,size);
  for(const para of value.normalize('NFC').split(/\r?\n/)){
   const rtl=arabic.test(para.match(/\p{L}/u)?.[0]??'');
   let runs:Run[]=[],used=0;
   const flush=()=>{
    ensure(leading);
    let cursor=rtl?left+max-used:left;
    // Reverse the order of words inside RTL spans, preserving Latin phrases.
    const groups:Run[][]=[];
    for(const run of runs){
     const previous=groups.at(-1);
     if(!previous || previous[0].rtl!==run.rtl && run.body.trim()){
      const gap=previous?.at(-1);
      if(gap && !gap.body.trim())previous!.pop();
      if(gap && !gap.body.trim())groups.push([gap]);
      groups.push([run]);
     }else previous.push(run);
    }
    for(const run of (rtl?groups.reverse():groups).flatMap(g=>g[0].rtl?g.reverse():g)){
     page.drawText(run.body,{x:cursor,y,size,font:run.rtl&&arabicFont?arabicFont:f,color:ink});
     cursor+=run.advance;
    }
    y-=leading; runs=[]; used=0;
   };
   // Shape Arabic words as a unit. Keep numbers and Latin identifiers in logical order.
   for(const token of para.match(/\s+|[\p{Script=Arabic}\p{M}]+|[^\s\p{Script=Arabic}\p{M}]+/gu)??[]){
    const isArabic=arabic.test(token);
    const body=isArabic?token:Array.from(token).map(ch=>{
     if(/\s/.test(ch))return ' ';
     try{f.encodeText(ch);return ch;}catch{return '?';}
    }).join('');
    const advance=measure(body,isArabic);
    if(used+advance>max&&runs.length)flush();
    if(advance<=max){
     if(used===0&&!body.trim())continue;
     runs.push({body,rtl:isArabic,advance}); used+=advance;
     continue;
    }
    // A very long reference or word must fit inside the printable area.
    let part='';
    for(const ch of body){
     if(part&&measure(part+ch,isArabic)>max){
      used=measure(part,isArabic);runs.push({body:part,rtl:isArabic,advance:used});flush();part='';
     }
     part+=ch;
    }
    used=measure(part,isArabic);runs.push({body:part,rtl:isArabic,advance:used});
   }
   flush();
  }
 }
 function sign(label:string,name:string,lines:Strokes){
  ensure(121);output(label+' : '+name,11,true);
  signatureBox(lines,margin,230,76);
 }
 function signatureBox(lines:Strokes,x:number,w:number,h:number){
  const top=y-4;
  page.drawRectangle({x,y:top-h,width:w,height:h,borderWidth:legacy ? .6 : .8,borderColor:legacy?ink:light});
  for(const line of lines) for(let i=1;i<line.length;i++){
   const [x0,y0]=line[i-1],[x1,y1]=line[i];
   page.drawLine({start:{x:x+4+x0*(w-8),y:top-4-y0*(h-8)},end:{x:x+4+x1*(w-8),y:top-4-y1*(h-8)},thickness:1,color:ink});
  }
  y=top-h-15;
 }
 // Snapshots predating the list of completed work retain the original printed layout.
 if(legacy&&signed){
  newPage();
  output('Procès-verbal de réception signé',22,true); y-=8;
  output(s.project,15,true);
  if(s.address)output(s.address);
  output('Entreprise : '+s.company+(s.company_details?' · '+s.company_details:''));
  if(s.client)output('Client : '+s.client+(s.client_address?' · '+s.client_address:''));
  output('Visite du '+printReceiptDate(s.date));
  output('Décision : '+receptionOutcomes[signed.outcome],12,true);
  output('Enregistré le '+date.toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+' (heure de Paris)');
  if(s.notes){y-=5;output('Observations',12,true);output(s.notes);}
  y-=5;output('Réserves au moment de la réception',12,true);
  if(!s.reserves.length)output('Aucune.');
  for(const r of s.reserves){
   output(r.title+(r.due_date?' · Échéance '+printReceiptDate(r.due_date):'')+(r.resolved_at?' · Levée le '+printReceiptDate(r.resolved_at):' · À lever'),11,true);
   if(r.description)output(r.description);
  }
  y-=8;sign('Signature du client',signed.signatory_client,signed.client_signature);
  sign('Signature du manager',signed.signatory_manager,signed.manager_signature);
  output('Empreinte du dossier signé (SHA-256) :',9);
  output(signed.content_hash,9);
  return Uint8Array.from(await pdf.save());
 }
 function section(title:string,space=60){
  ensure(space);y-=5;
  page.drawLine({start:{x:margin,y:y+5},end:{x:width-margin,y:y+5},thickness:.6,color:light});
  y-=14;page.drawText(title,{x:margin,y,font:bold,size:10,color:accent});y-=20;
 }
 newPage();
 output(title,22,true); y-=6;
 output(s.project,15,true);
 if(s.address)output(s.address);
 output('Visite du '+printReceiptDate(s.date));
 section('PARTIES');
 output('Entreprise · '+s.company+(s.company_details?' · '+s.company_details:''));
 output('Client · '+(s.client||signed?.signatory_client||'À renseigner')+(s.client_address?' · '+s.client_address:''));
 if(s.works?.length){
  section('TRAVAUX TERMINÉS');
  for(const work of s.works)output('• '+work);
 }
 if(s.notes){section('OBSERVATIONS');output(s.notes);}
 section('RÉSERVES AU MOMENT DE LA VISITE');
 if(!s.reserves.length)output('Aucune réserve saisie.');
 for(const [index,r] of s.reserves.entries()){
  ensure(r.photo_jpeg?220:48);
  output((index+1)+'. '+r.title+(r.due_date?' · Échéance '+printReceiptDate(r.due_date):'')+(r.resolved_at?' · Levée le '+printReceiptDate(r.resolved_at):' · À lever'),11,true);
  if(r.description)output(r.description);
  if(r.photo_jpeg){
   const image=await pdf.embedJpg(Uint8Array.from(Buffer.from(r.photo_jpeg,'base64')));
   const dims=image.scaleToFit(width-margin*2,155);
   if(y-dims.height-12<margin){newPage();output('Photo de la réserve '+(index+1),10,true);}
   page.drawImage(image,{x:margin,y:y-dims.height+6,...dims});y-=dims.height+10;
  }
 }
 section('DÉCISION ET SIGNATURES',signed?292:196);
 output(outcome?receptionOutcomes[outcome]:'Décision à confirmer avant signature',12,true);
 if(signed)output('Enregistré le '+date.toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+' (heure de Paris)',10);
 y-=8;
 const column=(width-margin*2-18)/2,second=margin+column+18;
 const artisanLabel='Signature de l’artisan';
 const names=[signed?.signatory_client,signed?.signatory_manager];
 const long=names.some(n=>n&&(arabic.test(n)?n.length>29:n.length>42));
 if(long){
  sign('Signature du client',names[0]??'',signed?.client_signature??[]);
  sign(artisanLabel,names[1]??'',signed?.manager_signature??[]);
 }else{
  const top=y;
  output('Signature du client',11,true,margin,column);
  if(names[0])output(names[0],10,false,margin,column);
  const bottom=y;y=top;
  output(artisanLabel,11,true,second,column);
  if(names[1])output(names[1],10,false,second,column);
  y=Math.min(bottom,y);
  const baseline=y;
  signatureBox(signed?.client_signature??[],margin,column,92);
  y=baseline;
  signatureBox(signed?.manager_signature??[],second,column,92);
 }
 if(signed){
  ensure(36);output('Empreinte du dossier signé (SHA-256)',9);output(signed.content_hash,9);
 }
 const pages=pdf.getPages();
 pages.forEach((sheet,i)=>{
  sheet.drawText('RÉCEPTION   /   '+s.reception_id.slice(0,8).toUpperCase()+'     ·     '+printReceiptDate(s.date),{x:margin,y:23,size:9,font,color:gray});
  sheet.drawText((i+1)+' / '+pages.length,{x:width-margin-24,y:23,size:9,font,color:gray});
 });
 return Uint8Array.from(await pdf.save());
}
