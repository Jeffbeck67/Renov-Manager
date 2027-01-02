import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {managerMembership} from '@/lib/workspace';
import {receptionId} from '@/lib/reception';
import {Submit} from './Submit';
import {Tr} from './Language';

async function openReceipt(project:string){
 'use server';
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/connexion');
 const {data:membership}=await managerMembership(db,user.id);
 if(!membership)redirect('/interventions');
 if(!receptionId.test(project))redirect('/gestion?tab=reception');
 const {data,error}=await db.rpc('open_project_reception',{p_workspace:membership.workspace_id,p_project:project});
 if(error||!data)redirect('/gestion?tab=reception&project='+project+'&indisponible=1');
 redirect('/reception-signature?id='+data);
}

export default function ReceptionButton({project,finished=false,label='Réception'}:{project:string;finished?:boolean;label?:string}){
 return <form action={openReceipt.bind(null,project)} style={{display:'inline-block',marginBlock:4}}>
  <Submit className={finished?'rm-primary':'secondary'}><Tr text={label}/></Submit>
 </form>;
}
