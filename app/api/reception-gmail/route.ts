import { NextResponse, type NextRequest } from 'next/server';
import { beginGoogleOAuth, consumeGoogleState, exchangeGoogleCode, oauthCookie } from '@/lib/reception-gmail';
import { pilotGmailManager, removeGmailConnection, saveGmailConnection } from '@/lib/reception-gmail-server';

export const runtime='nodejs';
const options={path:'/api/reception-gmail',httpOnly:true,secure:true,sameSite:'lax' as const};
function back(origin:string, message:string) {
 const result=NextResponse.redirect(new URL('/reception-gmail?etat='+message,origin),303);
 result.cookies.set(oauthCookie,'',{...options,maxAge:0});
 result.headers.set('Cache-Control','private, no-store');result.headers.set('Referrer-Policy','no-referrer');
 return result;
}
export async function POST(request:NextRequest){
 const actor=await pilotGmailManager();
 const origin=actor?.config.callback.origin;
 if(!actor||!origin||request.nextUrl.origin!==origin||request.headers.get('origin')!==origin){
  return new Response('Connexion Gmail indisponible sur cette adresse.',{status:403});
 }
 const data=await request.formData();
 if(data.get('action')==='disconnect'){
   const removed=await removeGmailConnection(actor.config,actor.user.id,true);
   return back(origin,removed?'deconnecte':'erreur');
 }
 if(data.get('action')!=='connect')return new Response('Action inconnue.',{status:400});
 const auth=beginGoogleOAuth(actor.config,actor.user.id);
 const result=NextResponse.redirect(auth.url,303);
 result.cookies.set(oauthCookie,auth.cookie,{...options,maxAge:auth.maxAge});
 result.headers.set('Cache-Control','private, no-store');result.headers.set('Referrer-Policy','no-referrer');
 return result;
}

export async function GET(request:NextRequest){
 const actor=await pilotGmailManager();
 if(!actor||request.nextUrl.origin!==actor.config.callback.origin){
  return new Response('Connexion Gmail indisponible sur cette adresse.',{status:403,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
 }
 const origin=actor.config.callback.origin;
 const verifier=consumeGoogleState(actor.config,actor.user.id,request.cookies.get(oauthCookie)?.value??'',request.nextUrl.searchParams.get('state')??'');
 if(!verifier)return back(origin,'session');
 if(request.nextUrl.searchParams.has('error'))return back(origin,'refuse');
 try{
  const refresh=await exchangeGoogleCode(actor.config,request.nextUrl.searchParams.get('code')??'',verifier);
  if(!refresh)return back(origin,'compte');
  const saved=await saveGmailConnection(actor.config,actor.user.id,refresh);
  return back(origin,saved?'connecte':'erreur');
 }catch{return back(origin,'erreur');}
}
