import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import { printReceiptDate, receptionOutcomes, type SignedReceipt, type Strokes } from './reception.ts';

export async function makeSignedReceptionPdf(signed: SignedReceipt) {
 const pdf=await PDFDocument.create(), font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const date=new Date(signed.signed_at);
 pdf.setCreationDate(date); pdf.setModificationDate(date);
 pdf.setTitle('Procès-verbal de réception signé'); pdf.setCreator('Renov Manager');
 const ink=rgb(.08,.15,.23), width=595.28,height=841.89,margin=44;
 let page:PDFPage,y=0;
 function newPage() { page=pdf.addPage([width,height]); y=height-margin; }
 function ensure(n:number) { if(y-n<margin)newPage(); }
 function output(value:string,size=11,heavy=false) {
  const f=heavy?bold:font;
  // Standard PDF fonts cover French. Unsupported pictograms are replaced
  // rather than blocking export of the signed record.
  const allowed=Array.from(value.normalize('NFC')).map(ch=>{
   if(ch==='\n')return ch;
   try{f.encodeText(ch);return ch;}catch{return '?';}
  }).join('');
  for(const para of allowed.split(/\r?\n/)){
   let line='';
   for(const chunk of para.match(/\S+| +/g)??[]){
    for (const char of chunk) {
     if(f.widthOfTextAtSize(line+char,size)>width-2*margin){ensure(size+6);page.drawText(line.trimEnd(),{x:margin,y,size,font:f,color:ink});y-=size+6;line='';}
     line+=char;
    }
   }
   ensure(size+6); page.drawText(line.trimEnd(),{x:margin,y,size,font:f,color:ink});y-=size+6;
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
