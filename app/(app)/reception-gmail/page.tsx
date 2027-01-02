import {Tr} from '@/components/Language';
import Link from 'next/link';
import { pilotGmailManager, readGmailConnection } from '@/lib/reception-gmail-server';

const messages={
 connecte:'Gmail est connecté pour l’envoi à votre compte manager.',
 deconnecte:'Gmail est déconnecté de Renov Manager.',
 session:'La tentative de connexion a expiré. Recommencez depuis cette page.',
 refuse:'Google n’a pas accordé l’autorisation. Aucun envoi ne sera effectué.',
 compte:'Utilisez le même compte Gmail vérifié que celui du manager et autorisez l’envoi.',
 erreur:'La connexion n’a pas été enregistrée. Réessayez.',
};
export default async function ReceptionGmail({searchParams}: {searchParams:Promise<{etat?:string}>}) {
 const actor=await pilotGmailManager();
 const {etat}=await searchParams;
 const info=etat&&Object.hasOwn(messages,etat)?messages[etat as keyof typeof messages]:null;
 const connected=actor?Boolean(await readGmailConnection(actor.config,actor.user.id)):false;
 return <section className="rm-panel stack" style={{maxWidth:720,margin:'20px auto'}}>
  <Link href="/gestion?tab=reception"><Tr text={"← Réceptions"}/></Link>
  <h1><Tr text={"Gmail · Réception des travaux"}/></h1>
  {info&&<p role="status">{info}</p>}
  {actor ? <>
   <p><Tr text={"Les copies signées sont envoyées uniquement à votre compte manager"}/> <strong>{actor.config.recipient}</strong>. Aucun e-mail client.</p>
   <p><Tr text={"Google demande votre identité et votre adresse pour vérifier le compte, et une autorisation d’envoi. Renov Manager ne demande pas l’accès à votre boîte de réception."}/></p>
   <p><Tr text={"État :"}/> <strong>{connected?'Connecté':'Non connecté'}</strong></p>
   <form action="/api/reception-gmail" method="post">
    <button className="rm-primary" name="action" value="connect">{connected?'Renouveler l’autorisation Google':'Connecter Gmail'}</button>
    {connected&&<button className="secondary" name="action" value="disconnect"><Tr text={"Déconnecter Gmail"}/></button>}
   </form>
  </>:<p><Tr text={"Gmail n’est pas encore configuré pour le pilote manager sur cette préversion. La signature et le téléchargement du document restent disponibles."}/></p>}
 </section>;
}
