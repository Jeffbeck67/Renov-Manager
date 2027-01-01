import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import { printReceiptDate, receptionOutcomes, type SignedReceipt, type Strokes } from './reception.ts';

export async function makeSignedReceptionPdf(signed: SignedReceipt) {
 const pdf=await PDFDocument.create(), font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const arabic=/\p{Script=Arabic}/u;
 const hasArabic=arabic.test(JSON.stringify(signed));
 pdf.registerFontkit(fontkit);
 const arabicFont=hasArabic?await pdf.embedFont(await readFile(process.cwd()+'/node_modules/@expo-google-fonts/noto-sans-arabic/400Regular/NotoSansArabic_400Regular.ttf'),{subset:true,customName:'NotoSansArabic'}):null;
 const date=new Date(signed.signed_at);
 pdf.setCreationDate(date); pdf.setModificationDate(date);
 pdf.setTitle('Procès-verbal de réception signé'); pdf.setCreator('Renov Manager');
 const ink=rgb(.08,.15,.23), width=595.28,height=841.89,margin=44;
 let page:PDFPage,y=0;
 function newPage() { page=pdf.addPage([width,height]); y=height-margin; }
 function ensure(n:number) { if(y-n<margin)newPage(); }
 function output(value:string,size=11,heavy=false) {
  const f=heavy?bold:font;
  const leading=arabicFont&&arabic.test(value)?size+12:size+6;
  const max=width-2*margin;
  type Run={body:string;rtl:boolean;advance:number};
  const measure=(body:string,rtl:boolean)=>(rtl&&arabicFont?arabicFont:f).widthOfTextAtSize(body,size);
  for(const para of value.normalize('NFC').split(/\r?\n/)){
   const rtl=arabic.test(para.match(/\p{L}/u)?.[0]??'');
   let runs:Run[]=[],used=0;
   const flush=()=>{
    ensure(leading);
    let cursor=rtl?width-margin-used:margin;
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
  const x=margin,h=76,w=230,top=y-4;
  page.drawRectangle({x,y:top-h,width:w,height:h,borderWidth:.6,borderColor:ink});
  for(const line of lines) for(let i=1;i<line.length;i++){
   const [x0,y0]=line[i-1],[x1,y1]=line[i];
   page.drawLine({start:{x:x+4+x0*(w-8),y:top-4-y0*(h-8)},end:{x:x+4+x1*(w-8),y:top-4-y1*(h-8)},thickness:1,color:ink});
  }
  y=top-h-15;
 }
 newPage();
 const s=signed.snapshot;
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
