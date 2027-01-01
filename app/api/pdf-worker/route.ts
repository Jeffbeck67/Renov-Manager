import {readFile} from 'node:fs/promises';

// Serve exactly the worker shipped with our pinned PDF.js. No document is sent to this endpoint.
export async function GET(){
 const worker=await readFile(process.cwd()+'/node_modules/pdfjs-dist/build/pdf.worker.min.mjs');
 return new Response(new Uint8Array(worker),{headers:{
   'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff',
   'Cache-Control':'private, max-age=86400',
 }});
}
